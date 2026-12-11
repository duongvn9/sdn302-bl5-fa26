// M4 - Làm bài (lõi: trộn đề ngẫu nhiên >= 3 câu ảnh sa hình + đếm giờ server + chấm điểm + chống thoát tab).
import { isObjectIdOrHexString } from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { ExamEvent } from '../models/ExamEvent.js';
import { Question } from '../models/Question.js';
import { buildShuffledExam, toClientExam } from '../services/shuffle.js';
import { gradeAttempt } from '../services/grading.js';

const MIN_SA_HINH_IMAGE_COUNT = 3;

// Tạo object kết quả tóm tắt dùng chung cho submit, quá giờ, thoát tab và xem lại trạng thái đã nộp.
function buildResultSummary(attempt, licenseType, autoSubmitted = false) {
  const total =
    attempt.failReason === 'absent' && (!attempt.questions || attempt.questions.length === 0)
      ? licenseType?.numQuestions ?? 30
      : attempt.questions.length;

  return {
    score: attempt.score,
    total,
    passScore: licenseType?.passScore ?? null,
    passed: Boolean(attempt.passed),
    missedCritical: Boolean(attempt.missedCritical),
    failReason: attempt.failReason ?? null,
    submittedAt: attempt.submittedAt,
    autoSubmitted: Boolean(autoSubmitted || attempt.failReason === 'tab_switch'),
  };
}

// Đóng gói đề trả cho client: luôn đi qua toClientExam để KHÔNG BAO GIỜ lộ correctKey hay isCritical.
function buildClientPayload(attempt, event, licenseType, { autoSubmitted = false } = {}) {
  const plain = typeof attempt.toObject === 'function' ? attempt.toObject() : attempt;
  const clientExam = toClientExam({
    ...plain,
    event: event?._id ?? plain.event,
  });

  const payload = {
    ...clientExam,
    // Trả giờ máy chủ để client tính độ lệch đồng hồ, tránh phụ thuộc đồng hồ máy thí sinh.
    serverNow: new Date(),
    examInfo: {
      title: event?.title ?? '',
      code: event?.code ?? '',
      licenseTypeCode: licenseType?.code ?? '',
      licenseTypeName: licenseType?.name ?? '',
      durationMinutes: licenseType?.durationMinutes ?? null,
      passScore: licenseType?.passScore ?? null,
    },
  };

  if (attempt.status === 'submitted') {
    payload.submittedAt = attempt.submittedAt;
    payload.result = buildResultSummary(attempt, licenseType, autoSubmitted);
  }

  return payload;
}

// Chấm điểm và chốt trạng thái submitted theo kiểu nguyên tử (chỉ chốt nếu vẫn đang in_progress).
// Nếu truyền failReason (ví dụ 'tab_switch'), bài thi bị buộc passed = false dù đạt bao nhiêu câu đúng.
async function finalizeAttempt(attempt, licenseType, now = new Date(), { failReason = null } = {}) {
  const graded = gradeAttempt(attempt, licenseType);
  const deadlineTime = new Date(attempt.deadlineAt).getTime();
  const isExpired = now.getTime() >= deadlineTime;
  const submittedAt = isExpired && !failReason ? new Date(deadlineTime) : now;
  const passed = failReason ? false : graded.passed;

  const updated = await ExamAttempt.findOneAndUpdate(
    { _id: attempt._id, status: 'in_progress' },
    {
      $set: {
        status: 'submitted',
        submittedAt,
        score: graded.score,
        passed,
        missedCritical: graded.missedCritical,
        failReason,
      },
    },
    { new: true }
  );

  if (updated) {
    return { attempt: updated, autoSubmitted: Boolean(isExpired || failReason), alreadySubmitted: false };
  }

  // Request khác vừa nộp trước đó vài mili-giây -> đọc lại bản đã chốt.
  const latest = await ExamAttempt.findById(attempt._id);
  return { attempt: latest ?? attempt, autoSubmitted: Boolean(isExpired || failReason), alreadySubmitted: true };
}

// Tải lượt thi kèm kỳ thi và hạng bằng để kiểm tra quyền và chấm điểm.
async function loadAttemptWithContext(attemptId) {
  return ExamAttempt.findById(attemptId).populate({
    path: 'event',
    populate: { path: 'licenseType' },
  });
}

function getEffectiveEventStatus(event, now) {
  if (typeof event.computeEffectiveStatus === 'function') {
    return event.computeEffectiveStatus(now);
  }
  if (event.manuallyClosed || event.status === 'closed') return 'closed';
  if (now > new Date(event.endAt)) return 'closed';
  if (event.status === 'open' || now >= new Date(event.startAt)) return 'open';
  return 'scheduled';
}

// Kiểm tra ca thi có đang trong khung giờ kích hoạt hay không; trả về lỗi cụ thể nếu chưa mở/đã đóng.
function getUnjoinableReason(event, now) {
  const effectiveStatus = getEffectiveEventStatus(event, now);
  if (effectiveStatus === 'open') return null;

  if (event.manuallyClosed) {
    return 'Ca thi đã được quản trị viên đóng.';
  }
  if (now < new Date(event.startAt)) {
    return 'Chưa tới thời gian bắt đầu ca thi. Ca thi sẽ tự động kích hoạt khi đến giờ.';
  }
  if (now > new Date(event.endAt)) {
    return 'Ca thi đã kết thúc thời gian làm bài.';
  }
  return 'Ca thi hiện không mở.';
}

// POST /api/attempts/join - thí sinh vào ca thi được phân công (bằng mã ca hoặc eventId).
export const join = asyncHandler(async (req, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const eventId = typeof req.body?.eventId === 'string' ? req.body.eventId.trim() : '';

  if (!code && !eventId) {
    return res.status(400).json({ message: 'Vui lòng nhập mã ca thi hoặc chọn ca thi được phân công.' });
  }
  if (eventId && !isObjectIdOrHexString(eventId)) {
    return res.status(400).json({ message: 'Mã định danh ca thi không hợp lệ.' });
  }

  const now = new Date();
  if (typeof ExamEvent.syncStatuses === 'function') {
    await ExamEvent.syncStatuses(now);
  }

  const event = eventId
    ? await ExamEvent.findById(eventId).populate('licenseType')
    : await ExamEvent.findOne({ code }).populate('licenseType');

  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy ca thi.' });
  }

  const licenseType = event.licenseType;
  if (!licenseType) {
    return res.status(400).json({ message: 'Ca thi chưa có cấu hình hạng bằng hợp lệ.' });
  }

  // Kiểm tra thí sinh có nằm trong danh sách phân công của ca thi này không.
  const assignedList = Array.isArray(event.assignedCandidates) ? event.assignedCandidates : [];
  const assignment = assignedList.find(
    (item) => String(item.candidate?._id ?? item.candidate) === String(req.user.id)
  );
  if (!assignment) {
    return res.status(403).json({
      message: 'Bạn không có trong danh sách thí sinh được phân công vào ca thi này.',
    });
  }
  if (assignment.absenceResolution === 'reassigned') {
    return res.status(403).json({
      message: 'Bạn đã được quản trị viên chuyển sang ca thi khác.',
    });
  }
  if (assignment.absenceResolution === 'absent_failed') {
    return res.status(409).json({
      message: 'Bạn đã bị ghi nhận vắng thi và đánh trượt ở ca thi này.',
    });
  }

  const existing = await ExamAttempt.findOne({ event: event._id, candidate: req.user.id });

  // Mỗi thí sinh chỉ có 1 lượt thi cho mỗi ca thi:
  // - Đã nộp -> chặn thi lại.
  // - Đang làm nhưng đã quá giờ (hoặc ca thi đã đóng) -> tự chấm rồi báo đã kết thúc.
  // - Đang làm và còn giờ -> trả lại đúng đề cũ để thí sinh làm tiếp (chống mất bài khi F5).
  if (existing) {
    if (existing.status === 'submitted') {
      return res.status(409).json({
        message: 'Bạn đã hoàn thành lượt thi của ca này.',
        attemptId: existing._id,
        status: 'submitted',
        result: buildResultSummary(existing, licenseType, false),
      });
    }

    const effectiveStatus = getEffectiveEventStatus(event, now);
    if (now >= new Date(existing.deadlineAt) || effectiveStatus === 'closed') {
      const { attempt: finalized } = await finalizeAttempt(existing, licenseType, now);
      return res.status(409).json({
        message: 'Lượt thi của bạn đã hết giờ và được hệ thống tự động chấm điểm.',
        attemptId: finalized._id,
        status: 'submitted',
        result: buildResultSummary(finalized, licenseType, true),
      });
    }

    return res.status(200).json(buildClientPayload(existing, event, licenseType));
  }

  // Tạo lượt thi mới: kiểm tra ca thi đã tự động kích hoạt (hoặc được mở) hay chưa.
  const unjoinableReason = getUnjoinableReason(event, now);
  if (unjoinableReason) {
    return res.status(403).json({ message: unjoinableReason });
  }

  const questionBank = await Question.find({ licenseTypes: licenseType._id }).lean();
  const minImages = Math.min(
    MIN_SA_HINH_IMAGE_COUNT,
    Math.max(0, (licenseType.numQuestions ?? 0) - (licenseType.criticalCount ?? 0))
  );

  let shuffledQuestions;
  try {
    shuffledQuestions = buildShuffledExam(questionBank, licenseType, {
      minImageCount: minImages,
    });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  const startedAt = new Date();
  const durationDeadline = startedAt.getTime() + licenseType.durationMinutes * 60 * 1000;
  const eventEndTime = new Date(event.endAt).getTime();
  // Hạn nộp lấy thời điểm sớm hơn giữa (lúc vào + thời lượng thi) và giờ kết thúc ca thi.
  const deadlineAt = new Date(Math.min(durationDeadline, eventEndTime));
  if (deadlineAt <= startedAt) {
    return res.status(403).json({ message: 'Ca thi đã kết thúc thời gian làm bài.' });
  }

  try {
    const attempt = await ExamAttempt.create({
      event: event._id,
      candidate: req.user.id,
      questions: shuffledQuestions,
      status: 'in_progress',
      startedAt,
      deadlineAt,
    });
    return res.status(201).json(buildClientPayload(attempt, event, licenseType));
  } catch (err) {
    // Nếu bấm đôi đồng thời gây đụng unique index (event, candidate), trả lại lượt vừa tạo.
    if (err?.code === 11000) {
      const raced = await ExamAttempt.findOne({ event: event._id, candidate: req.user.id });
      if (raced) {
        return res.status(200).json(buildClientPayload(raced, event, licenseType));
      }
    }
    throw err;
  }
});

// GET /api/attempts/:id - lấy đề đang làm (ẩn đáp án đúng); quá giờ thì tự chấm luôn.
export const getExam = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã lượt thi không hợp lệ.' });
  }

  const attempt = await loadAttemptWithContext(req.params.id);
  if (!attempt) {
    return res.status(404).json({ message: 'Không tìm thấy lượt thi.' });
  }
  if (String(attempt.candidate) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Bạn không có quyền truy cập lượt thi này.' });
  }

  const event = attempt.event;
  const licenseType = event?.licenseType;
  const now = new Date();

  if (attempt.status === 'in_progress' && now >= new Date(attempt.deadlineAt)) {
    if (!licenseType) {
      return res.status(500).json({ message: 'Không tìm thấy cấu hình hạng bằng để chấm điểm.' });
    }
    const { attempt: finalized } = await finalizeAttempt(attempt, licenseType, now);
    return res
      .status(200)
      .json(buildClientPayload(finalized, event, licenseType, { autoSubmitted: true }));
  }

  return res.status(200).json(buildClientPayload(attempt, event, licenseType));
});

// PATCH /api/attempts/:id/answer - lưu đáp án thí sinh chọn cho 1 câu theo vị trí câu trong đề đã trộn.
export const saveAnswer = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã lượt thi không hợp lệ.' });
  }

  const { questionIndex, selectedKey } = req.body ?? {};
  if (!Number.isInteger(questionIndex) || questionIndex < 0) {
    return res.status(400).json({ message: 'Chỉ số câu hỏi không hợp lệ.' });
  }
  if (selectedKey !== null && (typeof selectedKey !== 'string' || !selectedKey.trim())) {
    return res.status(400).json({ message: 'Đáp án chọn không hợp lệ.' });
  }

  const attempt = await ExamAttempt.findById(req.params.id);
  if (!attempt) {
    return res.status(404).json({ message: 'Không tìm thấy lượt thi.' });
  }
  if (String(attempt.candidate) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Bạn không có quyền chỉnh sửa lượt thi này.' });
  }

  const now = new Date();

  if (attempt.status === 'submitted') {
    const event = await ExamEvent.findById(attempt.event).populate('licenseType');
    return res.status(409).json({
      message: 'Bài thi đã được nộp, không thể thay đổi đáp án.',
      status: 'submitted',
      result: buildResultSummary(attempt, event?.licenseType, false),
    });
  }

  if (now >= new Date(attempt.deadlineAt)) {
    const event = await ExamEvent.findById(attempt.event).populate('licenseType');
    const licenseType = event?.licenseType;
    if (!licenseType) {
      return res.status(500).json({ message: 'Không tìm thấy cấu hình hạng bằng để chấm điểm.' });
    }
    const { attempt: finalized } = await finalizeAttempt(attempt, licenseType, now);
    return res.status(409).json({
      message: 'Đã hết giờ làm bài, hệ thống đã tự động nộp bài.',
      status: 'submitted',
      result: buildResultSummary(finalized, licenseType, true),
    });
  }

  if (questionIndex >= attempt.questions.length) {
    return res.status(400).json({ message: 'Câu hỏi không tồn tại trong đề thi.' });
  }

  const normalizedKey = selectedKey === null ? null : selectedKey.trim();
  const targetQuestion = attempt.questions[questionIndex];
  if (
    normalizedKey !== null &&
    !targetQuestion.options.some((opt) => String(opt.key) === normalizedKey)
  ) {
    return res.status(400).json({ message: 'Đáp án không thuộc danh sách lựa chọn của câu hỏi.' });
  }

  const updated = await ExamAttempt.findOneAndUpdate(
    {
      _id: attempt._id,
      candidate: req.user.id,
      status: 'in_progress',
      deadlineAt: { $gt: now },
    },
    { $set: { [`questions.${questionIndex}.selectedKey`]: normalizedKey } },
    { new: true }
  );

  if (!updated) {
    const [latest, event] = await Promise.all([
      ExamAttempt.findById(attempt._id),
      ExamEvent.findById(attempt.event).populate('licenseType'),
    ]);
    const licenseType = event?.licenseType;
    if (latest && latest.status === 'in_progress' && licenseType) {
      const { attempt: finalized } = await finalizeAttempt(latest, licenseType, new Date());
      return res.status(409).json({
        message: 'Đã hết giờ làm bài, hệ thống đã tự động nộp bài.',
        status: 'submitted',
        result: buildResultSummary(finalized, licenseType, true),
      });
    }
    return res.status(409).json({
      message: 'Bài thi đã được nộp, không thể thay đổi đáp án.',
      status: 'submitted',
      result: latest ? buildResultSummary(latest, licenseType, false) : null,
    });
  }

  const answeredCount = updated.questions.filter(
    (q) => q.selectedKey !== null && q.selectedKey !== undefined
  ).length;

  return res.status(200).json({
    questionIndex,
    selectedKey: normalizedKey,
    answeredCount,
    serverNow: new Date(),
  });
});

// POST /api/attempts/:id/submit - nộp bài và chấm điểm (idempotent nếu đã nộp).
export const submit = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã lượt thi không hợp lệ.' });
  }

  const attempt = await loadAttemptWithContext(req.params.id);
  if (!attempt) {
    return res.status(404).json({ message: 'Không tìm thấy lượt thi.' });
  }
  if (String(attempt.candidate) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Bạn không có quyền nộp lượt thi này.' });
  }

  const licenseType = attempt.event?.licenseType;
  if (!licenseType) {
    return res.status(500).json({ message: 'Không tìm thấy cấu hình hạng bằng để chấm điểm.' });
  }

  if (attempt.status === 'submitted') {
    return res.status(200).json({
      id: attempt._id,
      status: 'submitted',
      alreadySubmitted: true,
      ...buildResultSummary(attempt, licenseType, false),
    });
  }

  const { attempt: finalized, autoSubmitted, alreadySubmitted } = await finalizeAttempt(
    attempt,
    licenseType,
    new Date()
  );

  return res.status(200).json({
    id: finalized._id,
    status: finalized.status,
    alreadySubmitted,
    ...buildResultSummary(finalized, licenseType, autoSubmitted),
  });
});

// POST /api/attempts/:id/violate - thí sinh thoát khỏi tab làm bài -> tự động thu bài và đánh trượt,
// đồng thời lưu lại điểm thực tế cùng lý do vi phạm để Admin kiểm tra.
export const violateTab = asyncHandler(async (req, res) => {
  if (!isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ message: 'Mã lượt thi không hợp lệ.' });
  }

  const attempt = await loadAttemptWithContext(req.params.id);
  if (!attempt) {
    return res.status(404).json({ message: 'Không tìm thấy lượt thi.' });
  }
  if (String(attempt.candidate) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Bạn không có quyền thao tác trên lượt thi này.' });
  }

  const licenseType = attempt.event?.licenseType;
  if (!licenseType) {
    return res.status(500).json({ message: 'Không tìm thấy cấu hình hạng bằng để chấm điểm.' });
  }

  if (attempt.status === 'submitted') {
    return res.status(200).json({
      id: attempt._id,
      status: 'submitted',
      alreadySubmitted: true,
      ...buildResultSummary(attempt, licenseType, true),
    });
  }

  const { attempt: finalized, alreadySubmitted } = await finalizeAttempt(
    attempt,
    licenseType,
    new Date(),
    { failReason: 'tab_switch' }
  );

  return res.status(200).json({
    id: finalized._id,
    status: finalized.status,
    alreadySubmitted,
    ...buildResultSummary(finalized, licenseType, true),
  });
});
