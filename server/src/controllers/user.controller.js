import { z } from 'zod';
import { User, usernamePattern } from '../models/User.js';

const username = z.string().trim().toLowerCase().regex(usernamePattern, 'Tên tài khoản không hợp lệ.');
const password = z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Mật khẩu không được vượt quá 72 byte.'
);
const email = z.string().trim().toLowerCase().max(254).email('Email không hợp lệ.');
const phoneNumber = z.string().trim().max(32)
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, 'Số điện thoại không hợp lệ.'));
const accountFields = z.object({
  username,
  password,
  role: z.enum(['candidate', 'admin']).default('candidate'),
});
const createSchema = accountFields.extend({
  familyName: z.string().trim().min(1, 'Vui lòng nhập họ.').max(120),
  middleName: z.string().trim().max(120).default(''),
  givenName: z.string().trim().min(1, 'Vui lòng nhập tên.').max(120),
  email,
  phoneNumber,
}).transform((fields) => ({
  ...fields,
  fullName: [fields.familyName, fields.middleName, fields.givenName].filter(Boolean).join(' '),
})).refine(({ fullName }) => fullName.length <= 120, 'Họ và tên không được vượt quá 120 ký tự.');
// Client cũ chỉ gửi fullName. Duy trì định danh và địa chỉ dự phòng cho các yêu cầu đó.
const legacyCreateSchema = accountFields.extend({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên.').max(120),
  email: email.optional(),
  phoneNumber: phoneNumber.optional(),
}).transform((fields) => ({
  ...fields,
  email: fields.email ?? `${fields.username}@accounts.driveready.invalid`,
}));
const passwordSchema = z.object({ password, username: username.optional() });
const lockSchema = z.object({ locked: z.boolean() });
const nameCollation = { locale: 'vi', strength: 2 };
const listSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120, 'Từ khóa không được vượt quá 120 ký tự.').default(''),
  role: z.enum(['candidate', 'admin']).optional(),
  status: z.enum(['active', 'locked']).optional(),
});

function invalidInput(res, result) {
  return res.status(400).json({ message: result.error.issues[0].message });
}

function accountNotFound(res) {
  return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
}

function handleWriteError(res, error) {
  if (error.code === 11000) {
    const field = error.keyPattern?.email ? 'Email' : 'Tên tài khoản';
    return res.status(409).json({ message: `${field} đã được sử dụng.` });
  }
  throw error;
}

export async function list(req, res) {
  const input = listSchema.safeParse(req.query);
  if (!input.success) return invalidInput(res, input);

  const { page, pageSize, search, role, status } = input.data;
  const filter = {};
  if (search) {
    const text = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(text, 'i');
    filter.$or = [{ fullName: match }, { username: match }];
  }
  if (role) filter.role = role;
  // Tài khoản cũ có thể chưa có trường locked và vẫn được xem là đang hoạt động.
  if (status) filter.locked = status === 'locked' ? true : { $ne: true };

  const total = await User.countDocuments(filter).collation(nameCollation);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  // Với tài khoản cũ chỉ có fullName, dùng từ cuối trong họ tên để xếp thứ tự.
  const legacyGivenName = {
    $let: {
      vars: { lastWord: { $regexFind: {
        input: { $trim: { input: { $ifNull: ['$fullName', ''] } } },
        regex: /\S+$/,
      } } },
      in: '$$lastWord.match',
    },
  };
  const users = await User.aggregate([
    { $match: filter },
    { $project: { passwordHash: 0 } },
    { $set: { sortName: { $ifNull: ['$givenName', legacyGivenName] } } },
    { $sort: { sortName: 1, fullName: 1, _id: 1 } },
    { $skip: (currentPage - 1) * pageSize },
    { $limit: pageSize },
  ]).collation(nameCollation);

  return res.json({ users: users.map((user) => User.hydrate(user).toSafeJSON()), total, page: currentPage, pageSize });
}

export async function create(req, res) {
  const isLegacyRequest = req.body?.fullName !== undefined
    && req.body.familyName === undefined && req.body.givenName === undefined;
  const input = (isLegacyRequest ? legacyCreateSchema : createSchema).safeParse(req.body);
  if (!input.success) return invalidInput(res, input);

  try {
    const user = await User.createWithPassword(input.data);
    return res.status(201).json({ user: user.toSafeJSON() });
  } catch (error) {
    return handleWriteError(res, error);
  }
}

export async function resetPassword(req, res) {
  const input = passwordSchema.safeParse(req.body);
  if (!input.success) return invalidInput(res, input);

  const account = await User.findById(req.params.id).select('username');
  if (!account) return accountNotFound(res);
  if (!account.username && !input.data.username) {
    return res.status(400).json({ message: 'Hãy cấp tên đăng nhập cho tài khoản cũ này.' });
  }

  const filter = { _id: account.id };
  const fields = { passwordHash: await User.hashPassword(input.data.password) };
  if (!account.username) {
    // Chỉ cấp tên một lần nếu hai quản trị viên cùng sửa tài khoản cũ.
    filter.username = { $in: [null, ''] };
    fields.username = input.data.username;
  }
  try {
    const user = await User.findOneAndUpdate(
      filter,
      { $set: fields, $inc: { sessionVersion: 1 } },
      { new: true, runValidators: true }
    ).select('-passwordHash');
    if (!user) {
      return res.status(409).json({ message: 'Tài khoản vừa được cập nhật. Hãy tải lại danh sách.' });
    }
    return res.json({ user: user.toSafeJSON() });
  } catch (error) {
    return handleWriteError(res, error);
  }
}

export async function setLocked(req, res) {
  const input = lockSchema.safeParse(req.body);
  if (!input.success) return invalidInput(res, input);
  const { id } = req.params;
  const { locked } = input.data;
  if (locked && id.toLowerCase() === req.user.id) {
    return res.status(400).json({ message: 'Bạn không thể khóa tài khoản đang đăng nhập.' });
  }

  const update = { $set: { locked } };
  if (locked) update.$inc = { sessionVersion: 1 };
  const user = await User.findByIdAndUpdate(id, update, { new: true }).select('-passwordHash');
  if (!user) return accountNotFound(res);
  return res.json({ user: user.toSafeJSON() });
}
