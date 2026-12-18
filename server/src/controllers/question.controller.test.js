// Test kiểm tra dữ liệu câu hỏi gửi lên (M2.4), nhất là danh sách hạng bằng.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBody } from './question.controller.js';

const base = {
  content: 'Câu hỏi mẫu',
  options: [{ key: '1', text: 'A' }, { key: '2', text: 'B' }],
  correctKey: '2',
};

test('checkBody: licenseTypes hợp lệ hoặc không gửi thì qua', () => {
  assert.equal(checkBody(base), null);
  assert.equal(checkBody({ ...base, licenseTypes: ['507f1f77bcf86cd799439031'] }), null);
});

test('checkBody: licenseTypes sai định dạng thì báo lỗi thay vì để Mongoose ném 500', () => {
  assert.match(checkBody({ ...base, licenseTypes: ['abc'] }), /hạng bằng/);
  assert.match(checkBody({ ...base, licenseTypes: 'B' }), /hạng bằng/);
});
