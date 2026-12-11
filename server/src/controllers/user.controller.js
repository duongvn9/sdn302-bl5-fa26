import { z } from 'zod';
import { User, usernamePattern } from '../models/User.js';

const username = z.string().trim().toLowerCase().regex(usernamePattern, 'Tên tài khoản không hợp lệ.');
const password = z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Mật khẩu không được vượt quá 72 byte.'
);
const createSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên.').max(120),
  username,
  password,
  role: z.enum(['candidate', 'admin']).default('candidate'),
});
const passwordSchema = z.object({ password, username: username.optional() });
const lockSchema = z.object({ locked: z.boolean() });
const pageSchema = z.coerce.number().int().min(1).max(1000000).default(1);
const pageSize = 20;

function invalidInput(res, result) {
  return res.status(400).json({ message: result.error.issues[0].message });
}

function accountNotFound(res) {
  return res.status(404).json({ message: 'Không tìm thấy tài khoản.' });
}

function handleWriteError(res, error) {
  if (error.code === 11000) {
    return res.status(409).json({ message: 'Tên tài khoản đã được sử dụng.' });
  }
  throw error;
}

export async function list(req, res) {
  const page = pageSchema.safeParse(req.query.page);
  if (!page.success) return invalidInput(res, page);

  const [users, total] = await Promise.all([
    User.find().select('-passwordHash').sort({ _id: -1 }).skip((page.data - 1) * pageSize).limit(pageSize),
    User.countDocuments(),
  ]);
  return res.json({ users: users.map((user) => user.toSafeJSON()), total, pageSize });
}

export async function create(req, res) {
  const input = createSchema.safeParse(req.body);
  if (!input.success) return invalidInput(res, input);

  try {
    // Giữ khóa email duy nhất của dữ liệu cũ. Tài khoản được cấp chỉ dùng username để đăng nhập.
    const user = await User.createWithPassword({
      ...input.data,
      email: `${input.data.username}@accounts.driveready.invalid`,
    });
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
