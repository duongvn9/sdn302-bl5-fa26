// M5 - Kết quả & thống kê.
import mongoose from 'mongoose';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ExamAttempt } from '../models/ExamAttempt.js';
import { ExamEvent } from '../models/ExamEvent.js';
import { Question } from '../models/Question.js';
import { Category } from '../models/Category.js';
import { User, joinName } from '../models/User.js';
import '../models/LicenseType.js'; // đảm bảo model LicenseType đã đăng ký khi populate

// GET /api/attempts/:id/result - kết quả chi tiết 1 lượt thi (sau khi đã nộp bài).
export const myResult = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'ID lượt thi không hợp lệ.' });
  }

  const attempt = await ExamAttempt.findById(id)
    .populate({
      path: 'event',
      select: 'title code licenseType startAt endAt status',
      populate: {
        path: 'licenseType',
        select: 'code name numQuestions durationMinutes passScore',
      },
    })
    .populate('candidate', 'fullName familyName middleName givenName username email');

  if (!attempt) {
    return res.status(404).json({ message: 'Không tìm thấy lượt thi.' });
  }

  // Chỉ chủ lượt thi hoặc admin mới được phép xem kết quả.
  const candidateId = attempt.candidate?._id || attempt.candidate;
  const isOwner = String(candidateId) === String(req.user.id);
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Bạn không có quyền xem kết quả lượt thi này.' });
  }

  // Không trả đáp án đúng khi bài thi chưa nộp (bảo mật đáp án theo CLAUDE.md).
  if (attempt.status !== 'submitted') {
    return res.status(400).json({ message: 'Bài thi chưa được nộp, chưa thể xem kết quả.' });
  }

  // Khi thí sinh vắng thi ('absent'), mảng questions có thể rỗng -> lấy tổng số câu theo hạng bằng.
  const total =
    attempt.questions.length > 0
      ? attempt.questions.length
      : attempt.event?.licenseType?.numQuestions ?? 0;
  const passScore = attempt.event?.licenseType?.passScore ?? 0;
  const missedCritical =
    Boolean(attempt.missedCritical) ||
    attempt.questions.some((q) => q.isCritical && q.selectedKey !== q.correctKey);

  const candidate = attempt.candidate
    ? {
        id: attempt.candidate._id,
        fullName:
          joinName(attempt.candidate) ||
          attempt.candidate.get?.('fullName') ||
          attempt.candidate.fullName,
        username: attempt.candidate.username,
        email: attempt.candidate.email,
      }
    : null;

  return res.json({
    attempt: {
      id: attempt._id,
      status: attempt.status,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      score: attempt.score,
      total,
      passScore,
      passed: attempt.passed,
      missedCritical,
      failReason: attempt.failReason ?? null,
      event: attempt.event,
      candidate,
      questions: attempt.questions.map((q) => ({
        question: q.question,
        content: q.content,
        images: q.images,
        isCritical: q.isCritical,
        options: q.options,
        selectedKey: q.selectedKey,
        correctKey: q.correctKey,
        isCorrect: q.selectedKey === q.correctKey,
      })),
    },
  });
});

// GET /api/stats/events/:eventId - bảng điểm và thống kê của một kỳ thi (admin).
export const eventScoreboard = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  if (!mongoose.isObjectIdOrHexString(eventId)) {
    return res.status(400).json({ message: 'ID kỳ thi không hợp lệ.' });
  }

  await ExamEvent.syncStatuses();

  const event = await ExamEvent.findById(eventId)
    .populate('licenseType', 'code name numQuestions durationMinutes passScore')
    .lean();

  if (!event) {
    return res.status(404).json({ message: 'Không tìm thấy kỳ thi.' });
  }

  const [agg] = await ExamAttempt.aggregate([
    {
      $match: {
        event: new mongoose.Types.ObjectId(eventId),
        status: 'submitted',
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalSubmitted: { $sum: 1 },
              passedCount: { $sum: { $cond: ['$passed', 1, 0] } },
              avgScore: { $avg: '$score' },
              maxScore: { $max: '$score' },
              minScore: { $min: '$score' },
            },
          },
        ],
        scoreboard: [
          { $sort: { score: -1, submittedAt: 1 } },
          {
            $lookup: {
              from: User.collection.name,
              localField: 'candidate',
              foreignField: '_id',
              as: 'candidateInfo',
            },
          },
          { $unwind: { path: '$candidateInfo', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              attemptId: '$_id',
              score: 1,
              passed: 1,
              missedCritical: 1,
              failReason: 1,
              startedAt: 1,
              submittedAt: 1,
              totalQuestions: { $size: { $ifNull: ['$questions', []] } },
              candidate: {
                id: '$candidateInfo._id',
                fullName: '$candidateInfo.fullName',
                familyName: '$candidateInfo.familyName',
                middleName: '$candidateInfo.middleName',
                givenName: '$candidateInfo.givenName',
                username: '$candidateInfo.username',
                email: '$candidateInfo.email',
              },
            },
          },
        ],
      },
    },
  ]);

  const rawSummary = agg?.summary?.[0] || {};
  const totalSubmitted = rawSummary.totalSubmitted || 0;
  const passedCount = rawSummary.passedCount || 0;
  const failedCount = totalSubmitted - passedCount;
  const passRate = totalSubmitted > 0 ? Math.round((passedCount / totalSubmitted) * 1000) / 10 : 0;
  const avgScore =
    rawSummary.avgScore != null ? Math.round(rawSummary.avgScore * 100) / 100 : 0;

  const fallbackTotal = event.licenseType?.numQuestions ?? 0;
  const scoreboard = (agg?.scoreboard || []).map((row) => ({
    ...row,
    totalQuestions: row.totalQuestions > 0 ? row.totalQuestions : fallbackTotal,
    candidate: row.candidate?.id
      ? {
          id: row.candidate.id,
          fullName: joinName(row.candidate) || row.candidate.fullName,
          username: row.candidate.username,
          email: row.candidate.email,
        }
      : null,
  }));

  return res.json({
    event,
    summary: {
      totalSubmitted,
      passedCount,
      failedCount,
      passRate,
      avgScore,
      maxScore: rawSummary.maxScore ?? 0,
      minScore: rawSummary.minScore ?? 0,
    },
    scoreboard,
  });
});

// GET /api/stats/overview - thống kê tổng quan toàn hệ thống (admin).
export const overview = asyncHandler(async (req, res) => {
  await ExamEvent.syncStatuses();

  const [
    totalQuestions,
    totalCategories,
    totalCandidates,
    totalEvents,
    attemptAgg,
    recentEvents,
  ] = await Promise.all([
    Question.countDocuments(),
    Category.countDocuments(),
    User.countDocuments({ role: 'candidate' }),
    ExamEvent.countDocuments(),
    ExamAttempt.aggregate([
      { $match: { status: 'submitted' } },
      {
        $group: {
          _id: null,
          totalSubmitted: { $sum: 1 },
          passedCount: { $sum: { $cond: ['$passed', 1, 0] } },
          avgScore: { $avg: '$score' },
        },
      },
    ]),
    ExamEvent.find()
      .sort({ startAt: -1 })
      .populate('licenseType', 'code name numQuestions passScore')
      .lean(),
  ]);

  const rawAttempt = attemptAgg[0] || {};
  const totalSubmitted = rawAttempt.totalSubmitted || 0;
  const passedCount = rawAttempt.passedCount || 0;
  const passRate = totalSubmitted > 0 ? Math.round((passedCount / totalSubmitted) * 1000) / 10 : 0;
  const avgScore =
    rawAttempt.avgScore != null ? Math.round(rawAttempt.avgScore * 100) / 100 : 0;

  return res.json({
    overview: {
      totalQuestions,
      totalCategories,
      totalCandidates,
      totalEvents,
      totalSubmitted,
      passedCount,
      passRate,
      avgScore,
    },
    recentEvents,
  });
});
