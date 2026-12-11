// Test trộn đề. Chạy: npm test (trong thư mục server).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShuffledExam, toClientExam } from './shuffle.js';

// Ngân hàng giả: 3 chương, mỗi chương 10 câu thường; chương 1 có thêm 5 câu điểm liệt.
// Đáp án đúng luôn là key '2' với text 'đúng' để kiểm tra key đi theo text sau khi trộn.
const CATS = ['c1', 'c2', 'c3'];
let n = 0;
function makeQuestion(category, isCritical = false) {
  n += 1;
  return {
    _id: `q${n}`,
    content: `Câu ${n}`,
    images: [],
    category,
    isCritical,
    options: [
      { key: '1', text: 'sai 1' },
      { key: '2', text: 'đúng' },
      { key: '3', text: 'sai 3' },
      { key: '4', text: 'sai 4' },
    ],
    correctKey: '2',
  };
}
const bank = [
  ...CATS.flatMap((c) => Array.from({ length: 10 }, () => makeQuestion(c))),
  ...Array.from({ length: 5 }, () => makeQuestion('c1', true)),
];
const license = {
  numQuestions: 9,
  criticalCount: 1,
  structure: [
    { category: 'c1', count: 4 },
    { category: 'c2', count: 2 },
    { category: 'c3', count: 2 },
  ],
};

test('đề đủ số câu, không trùng, đúng số câu mỗi chương và đúng 1 câu điểm liệt', () => {
  const exam = buildShuffledExam(bank, license);
  assert.equal(exam.length, 9);
  assert.equal(new Set(exam.map((q) => q.question)).size, 9);
  assert.equal(exam.filter((q) => q.isCritical).length, 1);

  const byId = Object.fromEntries(bank.map((q) => [q._id, q]));
  const normalIn = (cat) => exam.filter((q) => !q.isCritical && byId[q.question].category === cat).length;
  assert.equal(normalIn('c1'), 4);
  assert.equal(normalIn('c2'), 2);
  assert.equal(normalIn('c3'), 2);
});

test('trộn đáp án nhưng key vẫn đi theo đúng text, correctKey giữ nguyên', () => {
  for (const q of buildShuffledExam(bank, license)) {
    assert.equal(q.correctKey, '2');
    assert.equal(q.options.find((o) => o.key === '2').text, 'đúng');
    assert.deepEqual(q.options.map((o) => o.key).sort(), ['1', '2', '3', '4']);
    assert.equal(q.selectedKey, null);
  }
});

test('không làm thay đổi ngân hàng câu hỏi gốc', () => {
  const before = JSON.stringify(bank);
  buildShuffledExam(bank, license);
  assert.equal(JSON.stringify(bank), before);
});

test('hai lần trộn cho ra thứ tự khác nhau (mỗi thí sinh một đề)', () => {
  const order = () => buildShuffledExam(bank, license).map((q) => q.question).join();
  const orders = new Set(Array.from({ length: 5 }, order));
  assert.ok(orders.size > 1);
});

test('báo lỗi khi cấu trúc đề không khớp numQuestions hoặc thiếu câu', () => {
  assert.throws(() => buildShuffledExam(bank, { ...license, numQuestions: 10 }), /numQuestions/);
  assert.throws(
    () => buildShuffledExam(bank, { ...license, numQuestions: 12, structure: [{ category: 'c2', count: 11 }] }),
    /không đủ/
  );
});

test('toClientExam bỏ correctKey và isCritical, giữ đáp án đã chọn', () => {
  const questions = buildShuffledExam(bank, license);
  questions[0].selectedKey = '3';
  const attempt = {
    _id: 'a1',
    event: 'e1',
    status: 'in_progress',
    startedAt: new Date(),
    deadlineAt: new Date(),
    questions,
  };
  const client = toClientExam(attempt);
  assert.equal(client.id, 'a1');
  assert.equal(client.questions.length, 9);
  assert.equal(client.questions[0].selectedKey, '3');
  const json = JSON.stringify(client);
  assert.ok(!json.includes('correctKey'));
  assert.ok(!json.includes('isCritical'));
  assert.deepEqual(client.questions[0].options, questions[0].options);
});

test('đảm bảo mỗi đề random có ít nhất 3 câu có hình ảnh sa hình thật khi bật minImageCount = 3', () => {
  const saHinhBank = [
    ...bank,
    ...[486, 487, 488, 489].map((num) => ({
      _id: `sa-${num}`,
      number: num,
      content: `Sa hình ${num}`,
      images: [`/images/q${num}.webp`],
      category: 'c3',
      isCritical: false,
      options: [
        { key: '1', text: 'sai' },
        { key: '2', text: 'đúng' },
      ],
      correctKey: '2',
    })),
  ];

  // Kiểm tra cả trường hợp có structure lẫn random không có structure
  for (let run = 0; run < 10; run++) {
    const structuredExam = buildShuffledExam(saHinhBank, license, { minImageCount: 3 });
    assert.ok(structuredExam.filter((q) => q.images.length > 0).length >= 3);

    const freeRandomExam = buildShuffledExam(
      saHinhBank,
      { numQuestions: 10, criticalCount: 1, structure: [] },
      { minImageCount: 3 }
    );
    assert.equal(freeRandomExam.length, 10);
    assert.equal(freeRandomExam.filter((q) => q.isCritical).length, 1);
    assert.ok(freeRandomExam.filter((q) => q.images.length > 0).length >= 3);
  }

  // Ngân hàng không có câu ảnh sa hình nào thì phải báo lỗi rõ ràng
  assert.throws(() => buildShuffledExam(bank, license, { minImageCount: 3 }), /hình ảnh sa hình/);
});
