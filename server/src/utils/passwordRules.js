import { z } from 'zod';

export const newPasswordSchema = z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự.').refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Mật khẩu không được vượt quá 72 byte.'
);
