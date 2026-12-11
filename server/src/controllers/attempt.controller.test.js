// Test controller làm bài thi (M4 + phân công ca thi + thoát tab tự đánh trượt).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { ExamEvent } from '../models/ExamEvent.js';
import { Question } from '../models/Question.js';
import { join, getExam, saveAnswer, submit, violateTab } from './attempt.controller.js';

const CANDIDATE_A = '507f1f77bcf86cd799439011';
const CANDIDATE_B = '507f1f77bcf86cd799439012';
const EVENT_ID = '507f1f77bcf86cd799439021';
const LICENSE_ID = '507f1f77bcf86cd799439031';
const ATTEMPT_ID = '507f1f77bcf86cd799439041';
const CAT_1 = '507f1f77bcf86cd799439051';

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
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

function makeLicenseType(overrides = {}) {
  return {
    _id: LICENSE_ID,
    code: 'B',
    name: 'Hạng B',
    numQuestions: 4,
    durationMinutes: 20,
    passScore: 3,
    criticalCount: 1,
    structure: [{ category: CAT_1, count: 3 }],
    ...overrides,
  };
}

function makeQuestionBank() {
  return [
    {
      _id: '507f1f77bcf86cd799439101',
      number: 486,
      content: 'Sa hình 1',
      images: ['/images/q486.webp'],
      category: CAT_1,
      isCritical: false,
      options: [
        { key: '1', text: 'Đáp án 1' },
        { key: '2', text: 'Đáp án 2' },
      ],
      correctKey: '2',
    },
    {
      _id: '507f1f77bcf86cd799439102',
      number: 487,
      content: 'Sa hình 2',
      images: ['/images/q487.webp'],
      category: CAT_1,
      isCritical: false,
      options: [
        { key: '1', text: 'Đáp án 1' },
        { key: '2', text: 'Đáp án 2' },
      ],
      correctKey: '1',
    },
    {
      _id: '507f1f77bcf86cd799439103',
      number: 488,
      content: 'Sa hình 3',
      images: ['/images/q488.webp'],
      category: CAT_1,
      isCritical: false,
      options: [
        { key: '1', text: 'Đáp án 1' },
        { key: '2', text: 'Đáp án 2' },
      ],
      correctKey: '2',
    },
    {
      _id: '507f1f77bcf86cd799439104',
      number: 19,
      content: 'Câu điểm liệt',
      images: [],
      category: CAT_1,
      isCritical: true,
      options: [
        { key: '1', text: 'Đáp án 1' },
        { key: '2', text: 'Đáp án 2' },
      ],
      correctKey: '2',
    },
  ];
}

function makeEvent(overrides = {}) {
  const now = Date.now();
  const event = {
    _id: EVENT_ID,
    title: 'Ca thi sáng',
    code: 'EXAM01',
    status: 'scheduled',
    manuallyClosed: false,
    startAt: new Date(now - 5 * 60 * 1000),
    endAt: new Date(now + 60 * 60 * 1000),
    licenseType: makeLicenseType(),
    assignedCandidates: [{ candidate: CANDIDATE_A }],
    ...overrides,
  };
  event.computeEffectiveStatus = function (at = new Date()) {
    if (this.manuallyClosed) return 'closed';
    if (at > new Date(this.endAt)) return 'closed';
    if (this.status === 'open' || at >= new Date(this.startAt)) return 'open';
    return 'scheduled';
  };
  event.isJoinable = function (at = new Date()) {
    return this.computeEffectiveStatus(at) === 'open';
  };
  return event;
}

function makeAttemptDoc(overrides = {}) {
  const now = Date.now();
  const event = overrides.event ?? makeEvent();
  return {
    _id: ATTEMPT_ID,
    event,
    candidate: CANDIDATE_A,
    status: 'in_progress',
    startedAt: new Date(now - 60 * 1000),
    deadlineAt: new Date(now + 19 * 60 * 1000),
    submittedAt: null,
    score: 0,
    passed: false,
    missedCritical: false,
    failReason: null,
    questions: [
      {
        question: '507f1f77bcf86cd799439101',
        content: 'Sa hình 1',
        images: ['/images/q486.webp'],
        isCritical: false,
        options: [
          { key: '2', text: 'Đáp án 2' },
          { key: '1', text: 'Đáp án 1' },
        ],
        correctKey: '2',
        selectedKey: '2',
      },
      {
        question: '507f1f77bcf86cd799439102',
        content: 'Sa hình 2',
        images: ['/images/q487.webp'],
        isCritical: false,
        options: [
          { key: '1', text: 'Đáp án 1' },
          { key: '2', text: 'Đáp án 2' },
        ],
        correctKey: '1',
        selectedKey: '1',
      },
      {
        question: '507f1f77bcf86cd799439103',
        content: 'Sa hình 3',
        images: ['/images/q488.webp'],
        isCritical: false,
        options: [
          { key: '2', text: 'Đáp án 2' },
          { key: '1', text: 'Đáp án 1' },
        ],
        correctKey: '2',
        selectedKey: '2',
      },
      {
        question: '507f1f77bcf86cd799439104',
        content: 'Câu điểm liệt',
        images: [],
        isCritical: true,
        options: [
          { key: '2', text: 'Đáp án 2' },
          { key: '1', text: 'Đáp án 1' },
        ],
        correctKey: '2',
        selectedKey: '2',
      },
    ],
    ...overrides,
  };
}

function mockFindByIdWithPopulate(t, doc) {
  return t.mock.method(ExamAttempt, 'findById', () => ({
    populate: async () => doc,
  }));
}

function mockEventFindOne(t, event) {
  t.mock.method(ExamEvent, 'syncStatuses', async () => {});
  return t.mock.method(ExamEvent, 'findOne', () => ({
    populate: async () => event,
  }));
}

function mockQuestionBank(t, questions) {
  return t.mock.method(Question, 'find', () => ({
    lean: async () => questions,
  }));
}

test('join: ca scheduled đến giờ tự kích hoạt, đề có >= 3 câu ảnh sa hình và ẩn đáp án', async (t) => {
  const shortEndAt = new Date(Date.now() + 5 * 60 * 1000);
  const event = makeEvent({ status: 'scheduled', endAt: shortEndAt });
  mockEventFindOne(t, event);
  t.mock.method(ExamAttempt, 'findOne', async () => null);
  mockQuestionBank(t, makeQuestionBank());

  let createdInput = null;
  t.mock.method(ExamAttempt, 'create', async (doc) => {
    createdInput = doc;
    return { _id: ATTEMPT_ID, ...doc };
  });

  const res = makeResponse();
  await join({ body: { code: ' exam01 ' }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.id, ATTEMPT_ID);
  assert.equal(res.body.questions.length, 4);
  assert.ok(res.body.questions.filter((q) => q.images.length > 0).length >= 3);
  assert.equal(new Date(createdInput.deadlineAt).getTime(), shortEndAt.getTime());

  const serialized = JSON.stringify(res.body);
  assert.equal(serialized.includes('correctKey'), false);
  assert.equal(serialized.includes('isCritical'), false);
});

test('join: thí sinh không được phân công vào ca thi bị chặn 403', async (t) => {
  mockEventFindOne(t, makeEvent({ assignedCandidates: [{ candidate: CANDIDATE_A }] }));
  const res = makeResponse();
  await join({ body: { code: 'EXAM01' }, user: { id: CANDIDATE_B, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 403);
  assert.match(res.body.message, /phân công/);
});

test('join: ca thi chưa tới giờ bắt đầu thì trả 403 và không tạo lượt thi', async (t) => {
  const now = Date.now();
  mockEventFindOne(
    t,
    makeEvent({
      status: 'scheduled',
      startAt: new Date(now + 15 * 60 * 1000),
      endAt: new Date(now + 75 * 60 * 1000),
    })
  );
  t.mock.method(ExamAttempt, 'findOne', async () => null);
  const createSpy = t.mock.method(ExamAttempt, 'create', async () => {
    throw new Error('Không được phép gọi create');
  });

  const res = makeResponse();
  await join({ body: { code: 'EXAM01' }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 403);
  assert.equal(createSpy.mock.callCount(), 0);
});

test('join: thí sinh đang thi vào lại cùng mã sẽ nhận đúng đề cũ (200)', async (t) => {
  const event = makeEvent();
  const existing = makeAttemptDoc({ event: EVENT_ID });
  mockEventFindOne(t, event);
  t.mock.method(ExamAttempt, 'findOne', async () => existing);

  const res = makeResponse();
  await join({ body: { code: 'EXAM01' }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.id, ATTEMPT_ID);
  assert.equal(res.body.questions[0].selectedKey, '2');
});

test('join: thí sinh đã nộp bài không được thi lại cùng kỳ (409)', async (t) => {
  const event = makeEvent();
  const existing = makeAttemptDoc({
    event: EVENT_ID,
    status: 'submitted',
    score: 4,
    passed: true,
    missedCritical: false,
    submittedAt: new Date(),
  });
  mockEventFindOne(t, event);
  t.mock.method(ExamAttempt, 'findOne', async () => existing);

  const res = makeResponse();
  await join({ body: { code: 'EXAM01' }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.attemptId, ATTEMPT_ID);
  assert.equal(res.body.result.passed, true);
});

test('join: xử lý bấm đôi đồng thời gặp lỗi trùng khóa 11000', async (t) => {
  const event = makeEvent();
  const raced = makeAttemptDoc({ event: EVENT_ID });
  mockEventFindOne(t, event);
  mockQuestionBank(t, makeQuestionBank());

  let calls = 0;
  t.mock.method(ExamAttempt, 'findOne', async () => {
    calls += 1;
    return calls === 1 ? null : raced;
  });
  t.mock.method(ExamAttempt, 'create', async () => {
    throw Object.assign(new Error('duplicate'), { code: 11000 });
  });

  const res = makeResponse();
  await join({ body: { code: 'EXAM01' }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.id, ATTEMPT_ID);
});

test('getExam: chặn thí sinh khác xem trộm đề (403)', async (t) => {
  mockFindByIdWithPopulate(t, makeAttemptDoc({ candidate: CANDIDATE_A }));

  const res = makeResponse();
  await getExam({ params: { id: ATTEMPT_ID }, user: { id: CANDIDATE_B, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 403);
});

test('getExam: quá deadlineAt thì tự chấm điểm và trả trạng thái submitted', async (t) => {
  const expiredDeadline = new Date(Date.now() - 5000);
  const expiredAttempt = makeAttemptDoc({ deadlineAt: expiredDeadline });
  expiredAttempt.questions[3].selectedKey = '1'; // sai câu điểm liệt
  mockFindByIdWithPopulate(t, expiredAttempt);

  let savedUpdate = null;
  t.mock.method(ExamAttempt, 'findOneAndUpdate', async (_filter, update) => {
    savedUpdate = update.$set;
    return { ...expiredAttempt, ...update.$set };
  });

  const res = makeResponse();
  await getExam({ params: { id: ATTEMPT_ID }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(savedUpdate.status, 'submitted');
  assert.equal(savedUpdate.score, 3);
  assert.equal(savedUpdate.passed, false);
  assert.equal(savedUpdate.missedCritical, true);
  assert.equal(res.body.status, 'submitted');
  assert.equal(res.body.result.autoSubmitted, true);
  assert.equal(JSON.stringify(res.body).includes('correctKey'), false);
});

test('saveAnswer: lưu đáp án hợp lệ và từ chối key không nằm trong options', async (t) => {
  const attempt = makeAttemptDoc({ event: EVENT_ID });
  t.mock.method(ExamAttempt, 'findById', async () => attempt);

  const badRes = makeResponse();
  await saveAnswer(
    {
      params: { id: ATTEMPT_ID },
      body: { questionIndex: 0, selectedKey: '9' },
      user: { id: CANDIDATE_A, role: 'candidate' },
    },
    badRes
  );
  assert.equal(badRes.statusCode, 400);

  t.mock.method(ExamAttempt, 'findOneAndUpdate', async (_filter, update) => {
    const updatedQuestions = attempt.questions.map((q, idx) =>
      idx === 0 ? { ...q, selectedKey: update.$set['questions.0.selectedKey'] } : q
    );
    return { ...attempt, questions: updatedQuestions };
  });

  const okRes = makeResponse();
  await saveAnswer(
    {
      params: { id: ATTEMPT_ID },
      body: { questionIndex: 0, selectedKey: '1' },
      user: { id: CANDIDATE_A, role: 'candidate' },
    },
    okRes
  );
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.questionIndex, 0);
  assert.equal(okRes.body.selectedKey, '1');
  assert.equal(okRes.body.answeredCount, 4);
});

test('saveAnswer: quá deadlineAt thì tự chấm và trả 409', async (t) => {
  const expiredAttempt = makeAttemptDoc({ event: EVENT_ID, deadlineAt: new Date(Date.now() - 2000) });
  t.mock.method(ExamAttempt, 'findById', async () => expiredAttempt);
  t.mock.method(ExamEvent, 'findById', () => ({
    populate: async () => makeEvent(),
  }));

  t.mock.method(ExamAttempt, 'findOneAndUpdate', async (_filter, update) => ({
    ...expiredAttempt,
    ...update.$set,
  }));

  const res = makeResponse();
  await saveAnswer(
    {
      params: { id: ATTEMPT_ID },
      body: { questionIndex: 0, selectedKey: '1' },
      user: { id: CANDIDATE_A, role: 'candidate' },
    },
    res
  );

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.status, 'submitted');
  assert.equal(res.body.result.score, 4);
  assert.equal(res.body.result.passed, true);
});

test('submit: chấm điểm chính xác và idempotent khi gọi nộp bài lần 2', async (t) => {
  const inProgress = makeAttemptDoc();
  mockFindByIdWithPopulate(t, inProgress);

  t.mock.method(ExamAttempt, 'findOneAndUpdate', async (_filter, update) => ({
    ...inProgress,
    ...update.$set,
  }));

  const firstRes = makeResponse();
  await submit({ params: { id: ATTEMPT_ID }, user: { id: CANDIDATE_A, role: 'candidate' } }, firstRes);

  assert.equal(firstRes.statusCode, 200);
  assert.equal(firstRes.body.status, 'submitted');
  assert.equal(firstRes.body.score, 4);
  assert.equal(firstRes.body.passed, true);

  const alreadySubmittedDoc = makeAttemptDoc({
    status: 'submitted',
    score: 4,
    passed: true,
    missedCritical: false,
    submittedAt: new Date(),
  });
  mockFindByIdWithPopulate(t, alreadySubmittedDoc);

  const secondRes = makeResponse();
  await submit({ params: { id: ATTEMPT_ID }, user: { id: CANDIDATE_A, role: 'candidate' } }, secondRes);

  assert.equal(secondRes.statusCode, 200);
  assert.equal(secondRes.body.alreadySubmitted, true);
});

test('violateTab: thí sinh thoát tab bị tự động nộp bài và đánh trượt dù đủ điểm tối đa', async (t) => {
  const inProgress = makeAttemptDoc(); // đang đúng 4/4 câu
  mockFindByIdWithPopulate(t, inProgress);

  let savedFields = null;
  t.mock.method(ExamAttempt, 'findOneAndUpdate', async (_filter, update) => {
    savedFields = update.$set;
    return { ...inProgress, ...update.$set };
  });

  const res = makeResponse();
  await violateTab({ params: { id: ATTEMPT_ID }, user: { id: CANDIDATE_A, role: 'candidate' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(savedFields.status, 'submitted');
  assert.equal(savedFields.score, 4); // vẫn lưu điểm thực tế cho Admin xem
  assert.equal(savedFields.passed, false); // buộc trượt
  assert.equal(savedFields.failReason, 'tab_switch');
  assert.equal(res.body.passed, false);
  assert.equal(res.body.failReason, 'tab_switch');
});
