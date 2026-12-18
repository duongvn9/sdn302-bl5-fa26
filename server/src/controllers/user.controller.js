import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { User, joinName, nameWithoutNumbers, usernamePattern } from '../models/User.js';
import { newPasswordSchema } from '../utils/passwordRules.js';

const username = z.string().trim().toLowerCase().regex(usernamePattern, 'Tên tài khoản không hợp lệ.');
const namePart = z.string().trim().max(120).regex(...nameWithoutNumbers);
const email = z.string().trim().toLowerCase().max(254).email('Email không hợp lệ.');
const phoneNumber = z.string().trim().max(32)
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, 'Số điện thoại không hợp lệ.'));
const accountFields = z.object({
  role: z.enum(['candidate', 'admin']).default('candidate'),
});
const createSchema = accountFields.extend({
  familyName: namePart.min(1, 'Vui lòng nhập họ.'),
  middleName: namePart.default(''),
  givenName: namePart.min(1, 'Vui lòng nhập tên.'),
  email,
  phoneNumber,
}).refine((fields) => joinName(fields).length <= 120, 'Họ và tên không được vượt quá 120 ký tự.');
// Client cũ có thể chỉ gửi fullName thay cho ba trường họ tên.
const legacyCreateSchema = accountFields.extend({
  fullName: namePart.min(1, 'Vui lòng nhập họ và tên.'),
  email: email.optional(),
  phoneNumber: phoneNumber.optional(),
}).transform(({ fullName, ...fields }) => {
  const [first, ...rest] = fullName.split(/\s+/);
  return {
    ...fields,
    familyName: rest.length ? first : undefined,
    middleName: rest.slice(0, -1).join(' '),
    givenName: rest.at(-1) ?? first,
  };
});
const passwordSchema = z.object({ password: newPasswordSchema, username: username.optional() });
const lockSchema = z.object({ locked: z.boolean() });
const nameCollation = { locale: 'vi', strength: 2 };
const displayName = {
  $let: {
    vars: {
      name: {
        $reduce: {
          input: ['$familyName', '$middleName', '$givenName'],
          initialValue: '',
          in: {
            $cond: [
              { $in: ['$$this', [null, '']] },
              '$$value',
              { $concat: ['$$value', { $cond: [{ $eq: ['$$value', ''] }, '', ' '] }, '$$this'] },
            ],
          },
        },
      },
    },
    in: { $cond: [{ $ne: ['$$name', ''] }, '$$name', { $ifNull: ['$fullName', ''] }] },
  },
};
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

function latinWords(name = '') {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .match(/[a-z]+/g) ?? [];
}

async function nextUsernameNumber(base) {
  const existing = await User.distinct('username', { username: new RegExp(`^${base}[1-9][0-9]{0,8}$`) });
  return existing.reduce((highest, username) => Math.max(highest, Number(username.slice(base.length))), 0) + 1;
}

export async function list(req, res) {
  const input = listSchema.safeParse(req.query);
  if (!input.success) return invalidInput(res, input);

  const { page, pageSize, search, role, status } = input.data;
  const filter = {};
  if (search) {
    const text = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp(text, 'i');
    filter.$or = [
      { username: match },
      { $expr: { $regexMatch: { input: displayName, regex: match } } },
    ];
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
        input: { $trim: { input: '$displayName' } },
        regex: /\S+$/,
      } } },
      in: '$$lastWord.match',
    },
  };
  const users = await User.aggregate([
    { $match: filter },
    { $project: { passwordHash: 0 } },
    { $set: { displayName } },
    { $set: { sortName: { $ifNull: ['$givenName', legacyGivenName] } } },
    { $sort: { sortName: 1, displayName: 1, _id: 1 } },
    { $skip: (currentPage - 1) * pageSize },
    { $limit: pageSize },
  ]).collation(nameCollation);

  return res.json({ users: users.map((user) => User.hydrate(user).toSafeJSON()), total, page: currentPage, pageSize });
}

export async function read(req, res) {
  const account = await User.findById(req.params.id).select('-passwordHash');
  if (!account) return accountNotFound(res);

  return res.json({ user: {
    ...account.toSafeJSON(),
    email: account.email?.endsWith('@accounts.driveready.invalid') ? null : account.email,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  } });
}

export async function create(req, res) {
  const isLegacyRequest = req.body?.fullName !== undefined
    && req.body.familyName === undefined && req.body.givenName === undefined;
  const input = (isLegacyRequest ? legacyCreateSchema : createSchema).safeParse(req.body);
  if (!input.success) return invalidInput(res, input);

  const initialPassword = randomBytes(12).toString('base64url');
  const passwordHash = await User.hashPassword(initialPassword);
  const { familyName, middleName, givenName } = input.data;
  const familyInitial = latinWords(familyName)[0]?.[0] ?? '';
  const middleInitials = latinWords(middleName).map((word) => word[0]).join('');
  const name = latinWords(givenName).join('') || 'user';
  const base = `${name}${familyInitial}${middleInitials}`.slice(0, 55);
  let number = await nextUsernameNumber(base);
  for (let attempt = 0; attempt < 10 && number <= 999999999; attempt++, number++) {
    const username = `${base}${number}`;
    try {
      const user = await User.create({
        ...input.data,
        username,
        email: input.data.email ?? `${username}@accounts.driveready.invalid`,
        passwordHash,
        mustChangePassword: true,
      });
      return res.set('Cache-Control', 'no-store').status(201).json({ user: user.toSafeJSON(), initialPassword });
    } catch (error) {
      // Dựa vào khóa duy nhất để xử lý cả hai yêu cầu cấp tài khoản cùng lúc.
      const nameCollision = error.keyPattern?.username || (!input.data.email && error.keyPattern?.email);
      if (error.code !== 11000 || !nameCollision) return handleWriteError(res, error);
    }
  }
  return res.status(409).json({ message: 'Chưa thể cấp tên tài khoản duy nhất. Vui lòng thử lại.' });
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
  const fields = { passwordHash: await User.hashPassword(input.data.password), mustChangePassword: true };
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
