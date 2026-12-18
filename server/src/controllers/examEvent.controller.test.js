// Test quản lý ca thi, tự động kích hoạt, phân công thí sinh và xử lý vắng mặt (M3).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExamEvent } from '../models/ExamEvent.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { LicenseType } from '../models/LicenseType.js';
import { User } from '../models/User.js';
import { create, failAbsent, reassignAbsent, update } from './examEvent.controller.js';

const ADMIN_ID = '507f1f77bcf86cd799439001';
const CANDIDATE_1 = '507f1f77bcf86cd799439011';
const CANDIDATE_2 = '507f1f77bcf86cd799439012';
const EVENT_1 = '507f1f77bcf86cd799439021';
const EVENT_2 = '507f1f77bcf86cd799439022';
const LICENSE_B_ID = '507f1f77bcf86cd799439031';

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

test('create: tự sinh mã, tự gắn Hạng B mặc định, tự kích hoạt open khi đang trong khung giờ ca', async (t) => {
  t.mock.method(LicenseType, 'findOne', async () => ({
    _id: LICENSE_B_ID,
    code: 'B',
    name: 'Hạng B',
    numQuestions: 30,
    durationMinutes: 20,
    passScore: 27,
  }));
  t.mock.method(User, 'find', () => ({
    select: async () => [{ _id: CANDIDATE_1 }, { _id: CANDIDATE_2 }],
  }));
  t.mock.method(ExamEvent, 'exists', async () => false);

  let savedDoc = null;
  t.mock.method(ExamEvent, 'create', async (doc) => {
    savedDoc = new ExamEvent({ _id: EVENT_1, ...doc });
    return savedDoc;
  });
  t.mock.method(ExamEvent, 'findById', () => ({
    populate: async () => savedDoc,
  }));

  const now = Date.now();
  const res = makeResponse();
  await create(
    {
      user: { id: ADMIN_ID, role: 'admin' },
      body: {
        title: 'Sát hạch ca sáng',
        shift: 'morning',
        startAt: new Date(now - 5 * 60_000).toISOString(),
        endAt: new Date(now + 55 * 60_000).toISOString(),
        candidateIds: [CANDIDATE_1, CANDIDATE_2],
      },
    },
    res
  );

  assert.equal(res.statusCode, 201);
  assert.match(res.body.code, /^[A-Z0-9]{6}$/);
  assert.equal(res.body.status, 'open');
  assert.equal(res.body.isJoinable, true);
  assert.equal(res.body.stats.totalAssigned, 2);
});

test('create: từ chối phân công tài khoản không có vai trò Thí sinh', async (t) => {
  t.mock.method(LicenseType, 'findOne', async () => ({ _id: LICENSE_B_ID, code: 'B' }));
  // Giả lập chỉ tìm thấy 1/2 user có role candidate (user còn lại là admin)
  t.mock.method(User, 'find', () => ({
    select: async () => [{ _id: CANDIDATE_1 }],
  }));

  const now = Date.now();
  const res = makeResponse();
  await create(
    {
      user: { id: ADMIN_ID, role: 'admin' },
      body: {
        title: 'Ca chiều',
        shift: 'afternoon',
        startAt: new Date(now + 10 * 60_000).toISOString(),
        endAt: new Date(now + 70 * 60_000).toISOString(),
        candidateIds: [CANDIDATE_1, ADMIN_ID],
      },
    },
    res
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Thí sinh/);
});

test('failAbsent: thí sinh vắng mặt sau khi hết ca bị đánh trượt và lưu kết quả vào ExamAttempt', async (t) => {
  const now = Date.now();
  const closedEvent = new ExamEvent({
    _id: EVENT_1,
    title: 'Ca sáng đã đóng',
    code: 'CA1111',
    licenseType: LICENSE_B_ID,
    startAt: new Date(now - 120 * 60_000),
    endAt: new Date(now - 60 * 60_000),
    status: 'closed',
    assignedCandidates: [{ candidate: CANDIDATE_1 }],
  });
  closedEvent.licenseType = { _id: LICENSE_B_ID, numQuestions: 30, passScore: 27 };
  closedEvent.save = async function () {
    return this;
  };

  t.mock.method(ExamEvent, 'findById', () => ({
    populate: async () => closedEvent,
  }));
  t.mock.method(ExamAttempt, 'findOne', async () => null);

  let createdAttempt = null;
  t.mock.method(ExamAttempt, 'create', async (doc) => {
    createdAttempt = { _id: '507f1f77bcf86cd799439099', ...doc };
    return createdAttempt;
  });

  const res = makeResponse();
  await failAbsent({ params: { id: EVENT_1, candidateId: CANDIDATE_1 } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(createdAttempt.passed, false);
  assert.equal(createdAttempt.score, 0);
  assert.equal(createdAttempt.failReason, 'absent');
  assert.equal(closedEvent.assignedCandidates[0].absenceResolution, 'absent_failed');
});

test('reassignAbsent: chuyển thí sinh vắng mặt từ ca đã đóng sang ca sắp tới', async (t) => {
  const now = Date.now();
  const sourceEvent = new ExamEvent({
    _id: EVENT_1,
    title: 'Ca sáng',
    code: 'CA1111',
    licenseType: LICENSE_B_ID,
    startAt: new Date(now - 120 * 60_000),
    endAt: new Date(now - 60 * 60_000),
    status: 'closed',
    assignedCandidates: [{ candidate: CANDIDATE_1 }],
  });
  const targetEvent = new ExamEvent({
    _id: EVENT_2,
    title: 'Ca chiều',
    code: 'CA2222',
    licenseType: LICENSE_B_ID,
    startAt: new Date(now + 60 * 60_000),
    endAt: new Date(now + 120 * 60_000),
    status: 'scheduled',
    assignedCandidates: [],
  });
  sourceEvent.save = async function () {
    return this;
  };
  targetEvent.save = async function () {
    return this;
  };

  t.mock.method(ExamEvent, 'findById', async (id) =>
    String(id) === EVENT_1 ? sourceEvent : targetEvent
  );
  t.mock.method(ExamAttempt, 'exists', async () => null);

  const res = makeResponse();
  await reassignAbsent(
    {
      params: { id: EVENT_1, candidateId: CANDIDATE_1 },
      body: { targetEventId: EVENT_2 },
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(sourceEvent.assignedCandidates[0].absenceResolution, 'reassigned');
  assert.equal(String(sourceEvent.assignedCandidates[0].reassignedToEvent), EVENT_2);
  assert.equal(targetEvent.assignedCandidates.length, 1);
  assert.equal(String(targetEvent.assignedCandidates[0].candidate), CANDIDATE_1);
});

test('update: không cho đổi hạng thi khi ca đã có thí sinh làm bài', async (t) => {
  const now = Date.now();
  const event = new ExamEvent({
    _id: EVENT_1,
    title: 'Ca sáng',
    code: 'CA2222',
    licenseType: LICENSE_B_ID,
    startAt: new Date(now + 10 * 60_000),
    endAt: new Date(now + 70 * 60_000),
    status: 'scheduled',
  });
  t.mock.method(ExamEvent, 'findById', async () => event);
  t.mock.method(ExamAttempt, 'exists', async () => ({ _id: 'attempt' }));
  let saved = false;
  t.mock.method(event, 'save', async () => { saved = true; });

  const res = makeResponse();
  await update(
    {
      params: { id: EVENT_1 },
      body: {
        title: 'Ca sáng',
        shift: 'morning',
        licenseType: '507f1f77bcf86cd799439032', // hạng khác hạng B
        startAt: event.startAt.toISOString(),
        endAt: event.endAt.toISOString(),
      },
    },
    res
  );

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /không thể đổi hạng/);
  assert.equal(saved, false);
});
