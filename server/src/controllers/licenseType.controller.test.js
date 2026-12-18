// Test kiểm tra cấu trúc đề của hạng bằng (M2.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkStructure } from './licenseType.controller.js';

const CAT_1 = '507f1f77bcf86cd799439041';
const CAT_2 = '507f1f77bcf86cd799439042';

test('checkStructure: bỏ trống hoặc không gửi thì hợp lệ (bốc ngẫu nhiên)', () => {
  assert.equal(checkStructure(undefined, 30, 1), null);
  assert.equal(checkStructure([], 30, 1), null);
});

test('checkStructure: tổng đúng numQuestions thì hợp lệ', () => {
  const structure = [{ category: CAT_1, count: 20 }, { category: CAT_2, count: 9 }];
  assert.equal(checkStructure(structure, 30, 1), null);
});

test('checkStructure: báo lỗi khi tổng lệch, thiếu chủ đề, số câu sai hoặc trùng chủ đề', () => {
  assert.match(checkStructure([{ category: CAT_1, count: 10 }], 30, 1), /không khớp/);
  assert.match(checkStructure([{ category: '', count: 29 }], 30, 1), /chọn chủ đề/);
  assert.match(checkStructure([{ category: CAT_1, count: 0 }], 1, 1), /số nguyên/);
  assert.match(checkStructure([{ category: CAT_1, count: 1.5 }], 30, 1), /số nguyên/);
  const dup = [{ category: CAT_1, count: 14 }, { category: CAT_1, count: 15 }];
  assert.match(checkStructure(dup, 30, 1), /một lần/);
  assert.match(checkStructure('abc', 30, 1), /không hợp lệ/);
});
