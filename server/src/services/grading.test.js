// Test chấm điểm. Chạy: npm test (trong thư mục server).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeAttempt } from './grading.js';

// Tạo nhanh 1 đề gồm `total` câu với số câu đúng và trạng thái câu điểm liệt tùy chỉnh.
function makeAttempt({ total = 30, normalCorrect = 26, criticalAnswers = [true] } = {}) {
  const normalCount = total - criticalAnswers.length;
  const questions = [];

  for (let i = 0; i < normalCount; i++) {
    const isRight = i < normalCorrect;
    questions.push({
      question: `q-normal-${i + 1}`,
      content: `Câu thường ${i + 1}`,
      images: [],
      isCritical: false,
      // Cố tình đặt đáp án đúng '2' ở vị trí đầu để chứng minh chấm theo key, không theo vị trí.
      options: [
        { key: '2', text: 'đúng' },
        { key: '1', text: 'sai' },
      ],
      correctKey: '2',
      selectedKey: isRight ? '2' : '1',
    });
  }

  criticalAnswers.forEach((answer, idx) => {
    questions.push({
      question: `q-critical-${idx + 1}`,
      content: `Câu điểm liệt ${idx + 1}`,
      images: [],
      isCritical: true,
      options: [
        { key: '3', text: 'đúng' },
        { key: '1', text: 'sai' },
      ],
      correctKey: '3',
      // true -> chọn đúng, false -> chọn sai, null -> bỏ trống
      selectedKey: answer === true ? '3' : answer === false ? '1' : null,
    });
  });

  return { questions };
}

const licenseB = { passScore: 27 };

test('đạt đúng passScore và đúng câu điểm liệt -> đỗ', () => {
  const attempt = makeAttempt({ total: 30, normalCorrect: 26, criticalAnswers: [true] });
  const result = gradeAttempt(attempt, licenseB);

  assert.deepEqual(result, {
    score: 27,
    total: 30,
    passScore: 27,
    passed: true,
    missedCritical: false,
  });
});

test('đủ điểm (29/30) nhưng chọn sai câu điểm liệt -> trượt vì điểm liệt', () => {
  const attempt = makeAttempt({ total: 30, normalCorrect: 29, criticalAnswers: [false] });
  const result = gradeAttempt(attempt, licenseB);

  assert.deepEqual(result, {
    score: 29,
    total: 30,
    passScore: 27,
    passed: false,
    missedCritical: true,
  });
});

test('đủ điểm (29/30) nhưng bỏ trống câu điểm liệt -> trượt vì điểm liệt', () => {
  const attempt = makeAttempt({ total: 30, normalCorrect: 29, criticalAnswers: [null] });
  const result = gradeAttempt(attempt, licenseB);

  assert.deepEqual(result, {
    score: 29,
    total: 30,
    passScore: 27,
    passed: false,
    missedCritical: true,
  });
});

test('dưới passScore (26/30) dù đúng câu điểm liệt -> trượt không phải do điểm liệt', () => {
  const attempt = makeAttempt({ total: 30, normalCorrect: 25, criticalAnswers: [true] });
  const result = gradeAttempt(attempt, licenseB);

  assert.deepEqual(result, {
    score: 26,
    total: 30,
    passScore: 27,
    passed: false,
    missedCritical: false,
  });
});

test('đề có nhiều câu điểm liệt: chỉ cần sai hoặc bỏ trống 1 câu là trượt', () => {
  const attempt = makeAttempt({ total: 30, normalCorrect: 28, criticalAnswers: [true, null] });
  const result = gradeAttempt(attempt, { passScore: 25 });

  assert.deepEqual(result, {
    score: 29,
    total: 30,
    passScore: 25,
    passed: false,
    missedCritical: true,
  });
});

test('bỏ trống toàn bộ bài làm -> 0 điểm, trượt và missedCritical = true nếu có câu điểm liệt', () => {
  const attempt = {
    questions: [
      { correctKey: '1', selectedKey: null, isCritical: false },
      { correctKey: '2', selectedKey: null, isCritical: true },
    ],
  };
  const result = gradeAttempt(attempt, { passScore: 2 });

  assert.deepEqual(result, {
    score: 0,
    total: 2,
    passScore: 2,
    passed: false,
    missedCritical: true,
  });
});
