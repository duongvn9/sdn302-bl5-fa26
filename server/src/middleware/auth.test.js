import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { requireAuth, requireSession } from './auth.js';

const userId = '652f5de6363db4992cb40997';

async function authenticate(t, account, claims = {}, middleware = requireAuth) {
  const originalSecret = env.jwtSecret;
  env.jwtSecret = randomUUID();
  t.after(() => { env.jwtSecret = originalSecret; });

  const find = t.mock.method(User, 'findById', () => ({ select: async () => account }));
  const token = jwt.sign({ id: userId, role: 'admin', ...claims }, env.jwtSecret, { expiresIn: '1m' });
  const req = { get: () => `Bearer ${token}` };
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  const next = t.mock.fn();
  await middleware(req, res, next);
  assert.deepEqual(find.mock.calls[0].arguments, [userId]);
  return { req, res, next };
}

test('chấp nhận token cũ đối với tài khoản chưa từng đặt lại mật khẩu hoặc bị khóa', async (t) => {
  const account = { role: 'admin', locked: false, sessionVersion: 0 };
  const { req, res, next } = await authenticate(t, account);
  assert.equal(res.statusCode, 200);
  assert.equal(next.mock.callCount(), 1);
  assert.deepEqual(req.user, { id: userId, role: 'admin' });
});

test('từ chối token đúng phiên của tài khoản đang bị khóa', async (t) => {
  const account = { role: 'admin', locked: true, sessionVersion: 1 };
  const { res, next } = await authenticate(t, account, { version: 1 });
  assert.equal(res.statusCode, 401);
  assert.equal(next.mock.callCount(), 0);
});

test('từ chối token đã thu hồi sau khi tài khoản hoạt động lại', async (t) => {
  const account = { role: 'admin', locked: false, sessionVersion: 2 };
  const { res, next } = await authenticate(t, account, { version: 1 });
  assert.equal(res.statusCode, 401);
  assert.equal(next.mock.callCount(), 0);
});

test('chặn phiên mật khẩu tạm trên route cần hoàn tất đăng nhập', async (t) => {
  const account = { role: 'admin', locked: false, sessionVersion: 0, mustChangePassword: true };
  const { res, next } = await authenticate(t, account);
  assert.equal(res.statusCode, 403);
  assert.equal(next.mock.callCount(), 0);
});

test('cho phiên mật khẩu tạm đi qua middleware của luồng đổi mật khẩu', async (t) => {
  const account = { role: 'admin', locked: false, sessionVersion: 0, mustChangePassword: true };
  const { res, next } = await authenticate(t, account, {}, requireSession);
  assert.equal(res.statusCode, 200);
  assert.equal(next.mock.callCount(), 1);
});
