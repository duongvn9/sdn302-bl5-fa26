// M3 - Quản lý ca thi / kỳ thi:
// - Admin chỉ lên lịch ngày giờ + ca ấn định và chọn các tài khoản vai trò Thí sinh để phân công.
// - Không tạo đề thủ công: đề thi được hệ thống sinh ngẫu nhiên riêng cho từng thí sinh khi vào ca.
// - Đến giờ bắt đầu, ca thi tự động kích hoạt (open); hết giờ tự động đóng (closed).
// - Khi ca kết thúc mà thí sinh không vào thi, Admin có 2 tùy chọn: chuyển ca (reassign) hoặc đánh trượt.
import { randomInt } from 'node:crypto';
import { isObjectIdOrHexString } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ExamEvent } from '../models/ExamEvent.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { LicenseType } from '../models/LicenseType.js';
import { User, joinName } from '../models/User.js';
import { gradeAttempt } from '../services/grading.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_SHIFTS = ['morning', 'afternoon', 'evening', 'custom'];

function randomShiftCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[randomInt(0, CODE_CHARS.length)];
  }
  return out;
}

async function generateUniqueCode() {
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = randomShiftCode(6);
    if (!(await ExamEvent.exists({ code }))) return code;
  }
  throw new Error('Không thể sinh mã ca thi không trùng. Vui lòng thử lại.');
}

function formatCandidateInfo(userDoc) {
  if (!userDoc || typeof userDoc !== 'object' || !('_id' in userDoc)) {
    return { id: String(userDoc ?? ''), fullName: 'Thí sinh', username: '' };
  }
  if (typeof userDoc.toSafeJSON === 'function') {
    const safe = userDoc.toSafeJSON();
    return {
      id: safe.id,
      fullName: safe.fullName || safe.username,
      username: safe.username,
      email: safe.email?.endsWith('@accounts.driveready.invalid') ? null : safe.email,
      phoneNumber: safe.phoneNumber ?? null,
      locked: Boolean(safe.locked),
    };
  }
  return {
    id: userDoc._id,
    fullName: joinName(userDoc) || userDoc.fullName || userDoc.username || 'Thí sinh',
    username: userDoc.username ?? '',
    email: userDoc.email?.endsWith('@accounts.driveready.invalid') ? null : userDoc.email ?? null,
    phoneNumber: userDoc.phoneNumber ?? null,
    locked: Boolean(userDoc.locked),
  };
}

// Tự động chốt điểm những lượt đang làm nhưng đã quá deadlineAt để Admin xem bảng kết quả chính xác.
async function finalizeExpiredAttempts(attempts, licenseType, now = new Date()) {
  if (!licenseType) return attempts;
  const results = [];
  for (const att of attempts) {
    if (att.status === 'in_progress' && now >= new Date(att.deadlineAt)) {
      const graded = gradeAttempt(att, licenseType);
      const updated = await ExamAttempt.findOneAndUpdate(
        { _id: att._id, status: 'in_progress' },
        {
          $set: {
            status: 'submitted',
            submittedAt: new Date(att.deadlineAt),
            score: graded.score,
            passed: graded.passed,
            missedCritical: graded.missedCritical,
          },
        },
        { new: true }
      );
      results.push(updated ?? att);
    } else {
      results.push(att);
    }
  }
  return results;
}

function summarizeAttempt(att, licenseType) {
  if (!att) return null;
  const answeredCount = Array.isArray(att.questions)
    ? att.questions.filter((q) => q.selectedKey !== null && q.selectedKey !== undefined).length
    : 0;
  const total =
    att.failReason === 'absent' && (!att.questions || att.questions.length === 0)
      ? licenseType?.numQuestions ?? 30
      : att.questions?.length ?? 0;

  return {
    id: att._id,
    status: att.status,
    startedAt: att.startedAt,
    deadlineAt: att.deadlineAt,
    submittedAt: att.submittedAt,
    score: att.score,
    total,
    passScore: licenseType?.passScore ?? null,
    passed: Boolean(att.passed),
    missedCritical: Boolean(att.missedCritical),
    failReason: att.failReason ?? null,
    answeredCount,
  };
}

// Kiểm tra danh sách candidateIds gửi lên đều hợp lệ và đều có role === 'candidate'.
async function validateCandidateIds(rawIds) {
  if (rawIds === undefined) return { ids: [] };
  if (!Array.isArray(rawIds)) {
    return { error: 'Danh sách thí sinh phân công phải là một mảng.' };
  }
  const uniqueIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];
  if (uniqueIds.some((id) => !isObjectIdOrHexString(id))) {
    return { error: 'Danh sách phân công có mã tài khoản không hợp lệ.' };
  }
  if (uniqueIds.length === 0) return { ids: [] };

  const found = await User.find({ _id: { $in: uniqueIds }, role: 'candidate' }).select('_id');
  if (found.length !== uniqueIds.length) {
    return { error: 'Chỉ được phân công những tài khoản có vai trò là Thí sinh.' };
  }
  return { ids: uniqueIds };
}

// Chọn hạng bằng mặc định (ưu tiên Hạng B) khi Admin chỉ lên lịch ca thi mà không chỉ định hạng bằng.
async function resolveLicenseType(licenseTypeId) {
  if (licenseTypeId) {
    if (!isObjectIdOrHexString(licenseTypeId)) return null;
    return LicenseType.findById(licenseTypeId);
  }
  return (await LicenseType.findOne({ code: 'B' })) ?? (await LicenseType.findOne().sort({ createdAt: 1 }));
}

function parseScheduleInput(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!title) return { error: 'Vui lòng nhập tên ca thi.' };

  const shift = body?.shift ?? 'morning';
  if (!VALID_SHIFTS.includes(shift)) {
    return { error: 'Ca thi không hợp lệ.' };
  }

  const startAt = new Date(body?.startAt);
  const endAt = new Date(body?.endAt);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    return { error: 'Vui lòng chọn ngày giờ bắt đầu và kết thúc hợp lệ.' };
  }
  if (endAt <= startAt) {
    return { error: 'Giờ kết thúc ca thi phải sau giờ bắt đầu.' };
  }

  return { title, shift, startAt, endAt };
}

function buildEventSummary(event, attempts, now) {
  const effectiveStatus =
    typeof event.computeEffectiveStatus === 'function'
      ? event.computeEffectiveStatus(now)
      : event.status;
  const attemptByCandidate = new Map(attempts.map((a) => [String(a.candidate), a]));
  const assigned = event.assignedCandidates ?? [];

  let inProgressCount = 0;
  let submittedCount = 0;
  let passedCount = 0;
  let failedCount = 0;
  let reassignedCount = 0;
  let absentPendingCount = 0;

  for (const entry of assigned) {
    const cid = String(entry.candidate?._id ?? entry.candidate);
    const att = attemptByCandidate.get(cid);
    if (att?.status === 'submitted') {
      submittedCount += 1;
      if (att.passed) passedCount += 1;
      else failedCount += 1;
    } else if (att?.status === 'in_progress') {
      inProgressCount += 1;
    } else if (entry.absenceResolution === 'reassigned') {
      reassignedCount += 1;
    } else if (entry.absenceResolution === 'absent_failed') {
      submittedCount += 1;
      failedCount += 1;
    } else if (effectiveStatus === 'closed') {
      absentPendingCount += 1;
    }
  }

  return {
    id: event._id,
    _id: event._id,
    title: event.title,
    shift: event.shift ?? 'morning',
    code: event.code,
    licenseType: event.licenseType,
    startAt: event.startAt,
    endAt: event.endAt,
    status: effectiveStatus,
    manuallyClosed: Boolean(event.manuallyClosed),
    isJoinable: effectiveStatus === 'open',
    stats: {
      totalAssigned: assigned.length,
      inProgressCount,
      submittedCount,
      passedCount,
      failedCount,
      reassignedCount,
      absentPendingCount,
    },
    createdAt: event.createdAt,
  };
}

// GET /api/exam-events - liệt kê toàn bộ ca thi cho Admin kèm thống kê nhanh.
export const list = asyncHandler(async (req, res) => {
  const now = new Date();
  await ExamEvent.syncStatuses(now);

  const events = await ExamEvent.find()
    .populate('licenseType', 'code name numQuestions durationMinutes passScore')
    .sort({ startAt: -1, createdAt: -1 });

  const eventIds = events.map((e) => e._id);
  const allAttempts = eventIds.length
    ? await ExamAttempt.find({ event: { $in: eventIds } })
    : [];

  const attemptsByEvent = new Map();
  for (const att of allAttempts) {
    const key = String(att.event);
    if (!attemptsByEvent.has(key)) attemptsByEvent.set(key, []);
    attemptsByEvent.get(key).push(att);
  }

  const summaries = [];
  for (const ev of events) {
    const rawAttempts = attemptsByEvent.get(String(ev._id)) ?? [];
    const syncedAttempts = await finalizeExpiredAttempts(rawAttempts, ev.licenseType, now);
    summaries.push(buildEventSummary(ev, syncedAttempts, now));
  }

  res.json(summaries);
});

// GET /api/exam-events/:id - chi tiết 1 ca thi kèm danh sách thí sinh, điểm, vi phạm và trạng thái vắng.
export const getOne = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã ca thi không hợp lệ.' });
  }

  const now = new Date();
  await ExamEvent.syncStatuses(now);

  const event = await ExamEvent.findById(req.params.id)
    .populate('licenseType', 'code name numQuestions durationMinutes passScore')
    .populate(
      'assignedCandidates.candidate',
      'familyName middleName givenName fullName username email phoneNumber locked'
    )
    .populate('assignedCandidates.reassignedToEvent', 'title code shift startAt endAt');

  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const rawAttempts = await ExamAttempt.find({ event: event._id });
  const attempts = await finalizeExpiredAttempts(rawAttempts, event.licenseType, now);
  const attemptByCandidate = new Map(attempts.map((a) => [String(a.candidate), a]));
  const effectiveStatus = event.computeEffectiveStatus(now);

  const roster = event.assignedCandidates.map((entry) => {
    const candidateInfo = formatCandidateInfo(entry.candidate);
    const att = attemptByCandidate.get(String(candidateInfo.id));
    const attemptSummary = summarizeAttempt(att, event.licenseType);

    let state = 'waiting';
    if (attemptSummary?.status === 'submitted') {
      state = 'submitted';
    } else if (attemptSummary?.status === 'in_progress') {
      state = 'in_progress';
    } else if (entry.absenceResolution === 'reassigned') {
      state = 'reassigned';
    } else if (entry.absenceResolution === 'absent_failed') {
      state = 'absent_failed';
    } else if (effectiveStatus === 'closed') {
      state = 'absent_pending';
    }

    return {
      candidate: candidateInfo,
      assignedAt: entry.assignedAt,
      state,
      absenceResolution: entry.absenceResolution ?? null,
      reassignedToEvent: entry.reassignedToEvent ?? null,
      resolvedAt: entry.resolvedAt ?? null,
      attempt: attemptSummary,
    };
  });

  const summary = buildEventSummary(event, attempts, now);
  res.json({
    ...summary,
    roster,
  });
});

// POST /api/exam-events - Admin lên lịch ca thi và phân công thí sinh.
export const create = asyncHandler(async (req, res) => {
  const parsed = parseScheduleInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  const now = new Date();
  if (parsed.endAt <= now) {
    return res.status(400).json({ message: 'Giờ kết thúc ca thi phải ở tương lai.' });
  }

  const licenseType = await resolveLicenseType(req.body?.licenseType);
  if (!licenseType) {
    return res.status(400).json({ message: 'Không tìm thấy cấu hình hạng bằng hợp lệ trong hệ thống.' });
  }

  const validatedCandidates = await validateCandidateIds(req.body?.candidateIds);
  if (validatedCandidates.error) {
    return res.status(400).json({ message: validatedCandidates.error });
  }

  const code =
    typeof req.body?.code === 'string' && req.body.code.trim()
      ? req.body.code.trim().toUpperCase()
      : await generateUniqueCode();

  if (await ExamEvent.exists({ code })) {
    return res.status(409).json({ message: 'Mã ca thi này đã tồn tại.' });
  }

  const initialStatus = now >= parsed.startAt ? 'open' : 'scheduled';
  const assignedCandidates = validatedCandidates.ids.map((id) => ({
    candidate: id,
    assignedAt: now,
  }));

  const event = await ExamEvent.create({
    title: parsed.title,
    shift: parsed.shift,
    code,
    licenseType: licenseType._id,
    startAt: parsed.startAt,
    endAt: parsed.endAt,
    status: initialStatus,
    manuallyClosed: false,
    assignedCandidates,
    createdBy: req.user?.id,
  });

  const populated = await ExamEvent.findById(event._id).populate(
    'licenseType',
    'code name numQuestions durationMinutes passScore'
  );
  res.status(201).json(buildEventSummary(populated ?? event, [], now));
});

// PUT /api/exam-events/:id - Admin sửa lịch ca thi và cập nhật danh sách thí sinh phân công.
export const update = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã ca thi không hợp lệ.' });
  }

  const event = await ExamEvent.findById(req.params.id);
  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const parsed = parseScheduleInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  // Đổi hạng thi: chỉ cho khi chưa ai làm bài, vì đề đã trộn lưu trong lượt thi theo hạng cũ
  // và chấm dựa vào passScore/numQuestions của hạng -> đổi giữa chừng sẽ chấm sai.
  if (req.body?.licenseType && String(req.body.licenseType) !== String(event.licenseType)) {
    if (await ExamAttempt.exists({ event: event._id })) {
      return res.status(409).json({ message: 'Ca thi đã có thí sinh làm bài, không thể đổi hạng thi.' });
    }
    const licenseType = await resolveLicenseType(req.body.licenseType);
    if (!licenseType) {
      return res.status(400).json({ message: 'Không tìm thấy hạng bằng đã chọn.' });
    }
    event.licenseType = licenseType._id;
  }

  if (req.body?.candidateIds !== undefined) {
    const validatedCandidates = await validateCandidateIds(req.body.candidateIds);
    if (validatedCandidates.error) {
      return res.status(400).json({ message: validatedCandidates.error });
    }

    const attempts = await ExamAttempt.find({ event: event._id }).select('candidate');
    const lockedCandidateIds = new Set(attempts.map((a) => String(a.candidate)));
    for (const existing of event.assignedCandidates) {
      if (existing.absenceResolution) {
        lockedCandidateIds.add(String(existing.candidate));
      }
    }

    const existingMap = new Map(
      event.assignedCandidates.map((entry) => [String(entry.candidate), entry])
    );
    const mergedIds = new Set([...validatedCandidates.ids, ...lockedCandidateIds]);
    const now = new Date();

    event.assignedCandidates = [...mergedIds].map((id) => {
      const prev = existingMap.get(id);
      return prev ?? { candidate: id, assignedAt: now };
    });
  }

  const now = new Date();
  event.title = parsed.title;
  event.shift = parsed.shift;
  event.startAt = parsed.startAt;
  event.endAt = parsed.endAt;
  if (parsed.endAt > now) {
    event.manuallyClosed = false;
  }
  event.status = event.computeEffectiveStatus(now);

  await event.save();
  const populated = await ExamEvent.findById(event._id).populate(
    'licenseType',
    'code name numQuestions durationMinutes passScore'
  );
  const attempts = await ExamAttempt.find({ event: event._id });
  res.json(buildEventSummary(populated ?? event, attempts, now));
});

// POST /api/exam-events/:id/open - Admin kích hoạt mở ca ngay (trước giờ hẹn nếu cần).
export const open = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã ca thi không hợp lệ.' });
  }

  const event = await ExamEvent.findById(req.params.id).populate(
    'licenseType',
    'code name numQuestions durationMinutes passScore'
  );
  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const now = new Date();
  if (now > new Date(event.endAt)) {
    return res.status(400).json({
      message: 'Ca thi đã quá giờ kết thúc. Vui lòng cập nhật lại thời gian kết thúc trước khi mở.',
    });
  }

  event.status = 'open';
  event.manuallyClosed = false;
  await event.save();

  const attempts = await ExamAttempt.find({ event: event._id });
  res.json(buildEventSummary(event, attempts, now));
});

// POST /api/exam-events/:id/close - Admin đóng ca thi sớm và tự động thu/chấm các bài đang làm dở.
export const close = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã ca thi không hợp lệ.' });
  }

  const event = await ExamEvent.findById(req.params.id).populate(
    'licenseType',
    'code name numQuestions durationMinutes passScore'
  );
  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const now = new Date();
  event.status = 'closed';
  event.manuallyClosed = true;
  await event.save();

  const inProgressAttempts = await ExamAttempt.find({ event: event._id, status: 'in_progress' });
  for (const att of inProgressAttempts) {
    if (event.licenseType) {
      const graded = gradeAttempt(att, event.licenseType);
      await ExamAttempt.findOneAndUpdate(
        { _id: att._id, status: 'in_progress' },
        {
          $set: {
            status: 'submitted',
            submittedAt: now,
            score: graded.score,
            passed: graded.passed,
            missedCritical: graded.missedCritical,
          },
        }
      );
    }
  }

  const attempts = await ExamAttempt.find({ event: event._id });
  res.json(buildEventSummary(event, attempts, now));
});

// POST /api/exam-events/:id/absent/:candidateId/fail - Đánh trượt thí sinh vắng mặt trong ca thi.
export const failAbsent = asyncHandler(async (req, res) => {
  const { id, candidateId } = req.params;
  if (!isObjectIdOrHexString(id) || !isObjectIdOrHexString(candidateId)) {
    return res.status(400).json({ message: 'Tham số ca thi hoặc thí sinh không hợp lệ.' });
  }

  const event = await ExamEvent.findById(id).populate('licenseType');
  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const now = new Date();
  if (event.computeEffectiveStatus(now) !== 'closed') {
    return res.status(400).json({
      message: 'Chỉ có thể xử lý thí sinh vắng mặt sau khi ca thi đã kết thúc hoặc đã đóng.',
    });
  }

  const entry = event.assignedCandidates.find((c) => String(c.candidate) === String(candidateId));
  if (!entry) {
    return res.status(404).json({ message: 'Thí sinh không nằm trong danh sách phân công của ca này.' });
  }
  if (entry.absenceResolution === 'reassigned') {
    return res.status(409).json({ message: 'Thí sinh này đã được chuyển sang ca thi khác.' });
  }

  const existingAttempt = await ExamAttempt.findOne({ event: event._id, candidate: candidateId });
  if (existingAttempt) {
    return res.status(409).json({ message: 'Thí sinh đã có bản ghi bài thi trong ca này.' });
  }

  // Tạo bản ghi ExamAttempt trượt do vắng mặt để lưu lại kết quả cho Admin và thống kê.
  const failedAttempt = await ExamAttempt.create({
    event: event._id,
    candidate: candidateId,
    questions: [],
    status: 'submitted',
    startedAt: now,
    deadlineAt: now,
    submittedAt: now,
    score: 0,
    passed: false,
    missedCritical: false,
    failReason: 'absent',
  });

  entry.absenceResolution = 'absent_failed';
  entry.resolvedAt = now;
  await event.save();

  res.status(200).json({
    message: 'Đã ghi nhận vắng thi và đánh trượt thí sinh.',
    attempt: summarizeAttempt(failedAttempt, event.licenseType),
  });
});

// POST /api/exam-events/:id/absent/:candidateId/reassign - Chuyển thí sinh vắng mặt sang ca thi khác.
export const reassignAbsent = asyncHandler(async (req, res) => {
  const { id, candidateId } = req.params;
  const { targetEventId } = req.body ?? {};
  if (
    !isObjectIdOrHexString(id) ||
    !isObjectIdOrHexString(candidateId) ||
    !isObjectIdOrHexString(targetEventId)
  ) {
    return res.status(400).json({ message: 'Vui lòng chọn ca thi đích hợp lệ.' });
  }
  if (String(id) === String(targetEventId)) {
    return res.status(400).json({ message: 'Ca thi mới phải khác ca thi hiện tại.' });
  }

  const [sourceEvent, targetEvent] = await Promise.all([
    ExamEvent.findById(id),
    ExamEvent.findById(targetEventId),
  ]);
  if (!sourceEvent) return res.status(404).json({ message: 'Không tìm thấy ca thi gốc.' });
  if (!targetEvent) return res.status(404).json({ message: 'Không tìm thấy ca thi chuyển đến.' });

  const now = new Date();
  if (sourceEvent.computeEffectiveStatus(now) !== 'closed') {
    return res.status(400).json({
      message: 'Chỉ có thể chuyển ca cho thí sinh vắng mặt sau khi ca thi đã kết thúc hoặc đã đóng.',
    });
  }
  if (targetEvent.computeEffectiveStatus(now) === 'closed') {
    return res.status(400).json({
      message: 'Chỉ có thể chuyển thí sinh sang ca thi sắp diễn ra hoặc đang mở.',
    });
  }

  const sourceEntry = sourceEvent.assignedCandidates.find(
    (c) => String(c.candidate) === String(candidateId)
  );
  if (!sourceEntry) {
    return res.status(404).json({ message: 'Thí sinh không nằm trong danh sách phân công của ca này.' });
  }
  if (sourceEntry.absenceResolution === 'absent_failed') {
    return res.status(409).json({ message: 'Thí sinh này đã bị đánh trượt do vắng thi.' });
  }

  if (await ExamAttempt.exists({ event: sourceEvent._id, candidate: candidateId })) {
    return res.status(409).json({ message: 'Thí sinh đã vào làm bài ở ca này nên không thể chuyển ca.' });
  }

  // Thêm thí sinh vào ca thi đích nếu chưa có (hoặc khôi phục nếu trước đó từng bị chuyển đi).
  const targetEntry = targetEvent.assignedCandidates.find(
    (c) => String(c.candidate) === String(candidateId)
  );
  if (!targetEntry) {
    targetEvent.assignedCandidates.push({ candidate: candidateId, assignedAt: now });
  } else if (targetEntry.absenceResolution === 'reassigned') {
    targetEntry.absenceResolution = null;
    targetEntry.reassignedToEvent = null;
    targetEntry.resolvedAt = null;
  }

  sourceEntry.absenceResolution = 'reassigned';
  sourceEntry.reassignedToEvent = targetEvent._id;
  sourceEntry.resolvedAt = now;

  await Promise.all([targetEvent.save(), sourceEvent.save()]);

  res.status(200).json({
    message: `Đã chuyển thí sinh sang ca "${targetEvent.title}".`,
    targetEvent: {
      id: targetEvent._id,
      title: targetEvent.title,
      code: targetEvent.code,
      startAt: targetEvent.startAt,
      endAt: targetEvent.endAt,
    },
  });
});

// DELETE /api/exam-events/:id - Xóa ca thi chưa phát sinh bài làm.
export const remove = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã ca thi không hợp lệ.' });
  }

  if (await ExamAttempt.exists({ event: req.params.id })) {
    return res.status(409).json({
      message: 'Ca thi đã có dữ liệu bài làm hoặc kết quả nên không thể xóa.',
    });
  }

  const deleted = await ExamEvent.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }
  res.json({ message: 'Đã xóa ca thi.' });
});

// GET /api/exam-events/my - Thí sinh xem danh sách các ca thi được Admin phân công cho mình.
export const myEvents = asyncHandler(async (req, res) => {
  const now = new Date();
  await ExamEvent.syncStatuses(now);

  const events = await ExamEvent.find({ 'assignedCandidates.candidate': req.user.id })
    .populate('licenseType', 'code name numQuestions durationMinutes passScore')
    .populate('assignedCandidates.reassignedToEvent', 'title code shift startAt endAt')
    .sort({ startAt: -1 });

  const eventIds = events.map((e) => e._id);
  const rawAttempts = eventIds.length
    ? await ExamAttempt.find({ event: { $in: eventIds }, candidate: req.user.id })
    : [];

  const attemptByEvent = new Map();
  for (const ev of events) {
    const matching = rawAttempts.filter((a) => String(a.event) === String(ev._id));
    const synced = await finalizeExpiredAttempts(matching, ev.licenseType, now);
    if (synced[0]) attemptByEvent.set(String(ev._id), synced[0]);
  }

  const items = events.map((ev) => {
    const effectiveStatus = ev.computeEffectiveStatus(now);
    const myEntry = ev.assignedCandidates.find(
      (c) => String(c.candidate) === String(req.user.id)
    );
    const att = attemptByEvent.get(String(ev._id));

    return {
      id: ev._id,
      title: ev.title,
      shift: ev.shift ?? 'morning',
      code: ev.code,
      licenseType: ev.licenseType,
      startAt: ev.startAt,
      endAt: ev.endAt,
      status: effectiveStatus,
      isJoinable:
        effectiveStatus === 'open' &&
        !myEntry?.absenceResolution &&
        att?.status !== 'submitted',
      absenceResolution: myEntry?.absenceResolution ?? null,
      reassignedToEvent: myEntry?.reassignedToEvent ?? null,
      attempt: summarizeAttempt(att, ev.licenseType),
    };
  });

  res.json(items);
});
