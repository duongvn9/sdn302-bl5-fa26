import assert from 'node:assert/strict';
import { test } from 'node:test';
import { User } from '../models/User.js';
import { create } from './user.controller.js';

function response() {
  return {
    set(name, value) {
      this[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('cấp tên từ họ tên tiếng Việt và thử hậu tố khi tên bị trùng', async (t) => {
  const distinct = t.mock.method(User, 'distinct', async () => []);
  const createUser = t.mock.method(User, 'create', async (fields) => {
    if (fields.username === 'datnv1') {
      throw Object.assign(new Error('Trùng tên tài khoản'), { code: 11000, keyPattern: { username: 1 } });
    }
    return new User(fields);
  });
  const res = response();
  await create({ body: {
    familyName: 'Nguyễn',
    middleName: 'Văn',
    givenName: 'Đạt',
    email: 'student@example.test',
    phoneNumber: '0901234567',
    username: 'manual-name',
    password: 'manual-password',
  } }, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res['Cache-Control'], 'no-store');
  assert.equal(res.body.user.username, 'datnv2');
  assert.equal(res.body.user.mustChangePassword, true);
  assert.match(res.body.initialPassword, /^[\w-]{16}$/);
  const [first, second] = createUser.mock.calls.map(({ arguments: [fields] }) => fields);
  assert.equal(first.username, 'datnv1');
  assert.equal(distinct.mock.calls[0].arguments[1].username.test('datnv1'), true);
  assert.equal(first.passwordHash, second.passwordHash);
  assert.equal(Object.hasOwn(first, 'fullName'), false);
  assert.equal(res.body.user.fullName, 'Nguyễn Văn Đạt');
  assert.equal(await new User(second).checkPassword(res.body.initialPassword), true);
  assert.equal(Object.hasOwn(res.body.user, 'passwordHash'), false);
});

test('email do admin nhập bị trùng vẫn trả lỗi thay vì thử tên khác', async (t) => {
  t.mock.method(User, 'distinct', async () => []);
  const createUser = t.mock.method(User, 'create', async () => {
    throw Object.assign(new Error('Trùng email'), { code: 11000, keyPattern: { email: 1 } });
  });
  const res = response();
  await create({ body: { fullName: 'Đỗ An', email: 'student@example.test' } }, res);

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.message, 'Email đã được sử dụng.');
  assert.equal(Object.hasOwn(res.body, 'initialPassword'), false);
  assert.equal(createUser.mock.callCount(), 1);
});

test('cấp số tiếp theo theo giá trị số của hậu tố đang có', async (t) => {
  t.mock.method(User, 'distinct', async () => ['and2', 'and10']);
  t.mock.method(User, 'create', async (fields) => new User(fields));
  const res = response();
  await create({ body: { fullName: 'Đỗ An' } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.user.username, 'and11');
});

test('tài khoản cũ chỉ lưu fullName vẫn trả tên hiển thị như trước', () => {
  const oldUser = User.hydrate({
    fullName: 'Đỗ An',
    username: 'do.an',
    email: 'legacy@example.test',
    passwordHash: 'hash',
  });
  assert.equal(User.schema.path('fullName'), undefined);
  assert.equal(oldUser.toSafeJSON().fullName, 'Đỗ An');
  assert.equal(oldUser.validateSync(), undefined);
});

test('từ chối chữ số ở mọi trường họ tên trước khi tạo tài khoản', async (t) => {
  const hashPassword = t.mock.method(User, 'hashPassword', async () => 'hash');
  const valid = {
    familyName: 'Nguyễn',
    middleName: 'Văn',
    givenName: 'Đạt',
    email: 'student@example.test',
    phoneNumber: '0901234567',
  };
  for (const body of [
    { ...valid, familyName: 'Nguyễn1' },
    { ...valid, middleName: 'Văn２' },
    { ...valid, givenName: 'Đạt٣' },
    { fullName: 'Nguyễn Văn Đạt4' },
  ]) {
    const res = response();
    await create({ body }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.message, 'Họ và tên không được chứa chữ số.');
  }
  assert.equal(hashPassword.mock.callCount(), 0);
});

test('model User từ chối chữ số khi ghi tên trực tiếp', () => {
  const user = new User({
    familyName: 'Nguyễn1',
    middleName: 'Văn２',
    givenName: 'Đạt٣',
    username: 'datnv1',
    email: 'student@example.test',
    passwordHash: 'hash',
  });
  const { errors } = user.validateSync();
  assert.deepEqual(Object.keys(errors).sort(), ['familyName', 'givenName', 'middleName']);
});
