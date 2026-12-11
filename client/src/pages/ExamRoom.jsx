// M4.5 - Phòng làm bài thi: hiển thị đề đã trộn, ảnh, đồng hồ đếm ngược theo giờ server,
// tự lưu đáp án từng câu, đánh dấu câu xem lại, xác nhận nộp bài và tự nộp khi hết giờ.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Modal, Spinner } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import api, { AUTH_TOKEN_KEY } from '../api/axios.js';
import { roleHome } from '../authNavigation.js';
import './ExamRoom.css';

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];
const LOW_TIME_SECONDS = 120; // cảnh báo khi còn dưới 2 phút

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatDateTime(value) {
  if (!value) return 'Chưa có';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Chưa có';
  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function buildFailReason(result) {
  if (!result || result.passed) return null;
  if (result.failReason === 'tab_switch') {
    return 'Vi phạm quy chế phòng thi: Bạn đã rời khỏi tab làm bài nên hệ thống tự động thu bài và đánh trượt.';
  }
  if (result.failReason === 'absent') {
    return 'Vắng mặt trong ca thi được phân công nên bị đánh trượt.';
  }
  const underScore = result.passScore != null && result.score < result.passScore;
  if (result.missedCritical && underScore) {
    return `Chưa đạt số câu đúng tối thiểu (${result.score}/${result.passScore}) và sai hoặc bỏ trống câu điểm liệt.`;
  }
  if (result.missedCritical) {
    return 'Sai hoặc bỏ trống câu điểm liệt nên bài thi bị tính trượt theo quy định sát hạch.';
  }
  if (underScore) {
    return `Số câu đúng (${result.score}/${result.total}) chưa đạt mức tối thiểu ${result.passScore} câu.`;
  }
  return 'Bài thi chưa đạt yêu cầu.';
}

export default function ExamRoom() {
  const { attemptId } = useParams();
  const navigate = useNavigate();

  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flaggedIndices, setFlaggedIndices] = useState(() => new Set());
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [saveError, setSaveError] = useState('');
  const [remainingMs, setRemainingMs] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Lưu độ lệch giữa giờ server và giờ máy client để đếm ngược chuẩn theo deadlineAt.
  const clockOffsetRef = useRef(0);
  // Tránh gọi tự nộp lặp lại khi đồng hồ về 00:00 hoặc khi rời tab.
  const autoSubmitTriggeredRef = useRef(false);
  const violationTriggeredRef = useRef(false);
  // Chờ các request lưu đáp án đang bay hoàn tất trước khi gửi submit.
  const pendingSavesRef = useRef(new Map());
  // Đánh số thứ tự từng lần chọn ở mỗi câu để phản hồi đến trễ không ghi đè lựa chọn mới hơn.
  const saveSeqRef = useRef(new Map());

  const syncClockOffset = useCallback((serverNow) => {
    if (!serverNow) return;
    const serverTime = new Date(serverNow).getTime();
    if (!Number.isNaN(serverTime)) {
      clockOffsetRef.current = serverTime - Date.now();
    }
  }, []);

  const fetchExam = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get(`/attempts/${attemptId}`);
      syncClockOffset(data.serverNow);
      setExam(data);
      setCurrentIndex(0);
      autoSubmitTriggeredRef.current = data.status === 'submitted';
      violationTriggeredRef.current = data.status === 'submitted';

      if (data.status === 'in_progress' && data.deadlineAt) {
        const left = new Date(data.deadlineAt).getTime() - (Date.now() + clockOffsetRef.current);
        setRemainingMs(Math.max(0, left));
      } else {
        setRemainingMs(0);
      }
    } catch (error) {
      setLoadError(
        error.response?.data?.message || 'Không thể tải đề thi. Vui lòng kiểm tra kết nối và thử lại.'
      );
    } finally {
      setLoading(false);
    }
  }, [attemptId, syncClockOffset]);

  useEffect(() => {
    fetchExam();
  }, [fetchExam]);

  const applySubmittedResult = useCallback((resultPayload) => {
    setShowConfirmModal(false);
    setSubmitError('');
    setRemainingMs(0);
    setExam((prev) =>
      prev
        ? {
            ...prev,
            status: 'submitted',
            submittedAt: resultPayload.submittedAt ?? prev.submittedAt,
            result: {
              score: resultPayload.score,
              total: resultPayload.total ?? prev.questions.length,
              passScore: resultPayload.passScore ?? prev.examInfo?.passScore ?? null,
              passed: Boolean(resultPayload.passed),
              missedCritical: Boolean(resultPayload.missedCritical),
              failReason: resultPayload.failReason ?? prev.result?.failReason ?? null,
              submittedAt: resultPayload.submittedAt ?? null,
              autoSubmitted: Boolean(resultPayload.autoSubmitted),
            },
          }
        : prev
    );
  }, []);

  const handleSubmit = useCallback(
    async ({ auto = false } = {}) => {
      if (submitting) return;
      setSubmitting(true);
      setSubmitError('');

      try {
        // Đợi tối đa 2.5 giây cho các request lưu đáp án vừa bấm kịp ghi xuống DB.
        const inFlight = Array.from(pendingSavesRef.current.values());
        if (inFlight.length > 0) {
          await Promise.race([
            Promise.allSettled(inFlight),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]);
        }

        const { data } = await api.post(`/attempts/${attemptId}/submit`);
        applySubmittedResult({
          ...data,
          autoSubmitted: Boolean(data.autoSubmitted || auto),
        });
      } catch (error) {
        if (error.response?.status === 409 && error.response?.data?.result) {
          applySubmittedResult(error.response.data.result);
        } else {
          setSubmitError(
            error.response?.data?.message || 'Không thể nộp bài lúc này. Vui lòng thử lại.'
          );
          if (auto) {
            autoSubmitTriggeredRef.current = false;
          }
        }
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, applySubmittedResult, submitting]
  );

  // Bộ đếm ngược thời gian làm bài dựa theo deadlineAt + clockOffsetRef.
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress' || !exam.deadlineAt) return undefined;

    const deadlineTime = new Date(exam.deadlineAt).getTime();
    const tick = () => {
      const left = Math.max(0, deadlineTime - (Date.now() + clockOffsetRef.current));
      setRemainingMs(left);
      if (left === 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        handleSubmit({ auto: true });
      }
    };

    tick();
    const timerId = window.setInterval(tick, 500);
    return () => window.clearInterval(timerId);
  }, [exam, handleSubmit]);

  // Tự động thu bài và đánh trượt ngay khi thí sinh chuyển tab hoặc ẩn trình duyệt trong lúc đang thi.
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress') return undefined;

    const triggerTabViolation = () => {
      if (violationTriggeredRef.current || autoSubmitTriggeredRef.current) return;
      violationTriggeredRef.current = true;
      autoSubmitTriggeredRef.current = true;

      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

      // Dùng fetch kèm keepalive: true để trình duyệt vẫn gửi yêu cầu thành công ngay cả khi tab bị ẩn/đóng.
      fetch(`${baseUrl}/attempts/${attemptId}/violate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: 'tab_switch' }),
        keepalive: true,
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('violate failed');
          const data = await res.json();
          applySubmittedResult(data);
        })
        .catch(() => {
          // Nếu kết nối gián đoạn lúc tab ẩn, tải lại trạng thái từ server khi thí sinh quay lại tab.
          fetchExam();
        });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        triggerTabViolation();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [applySubmittedResult, attemptId, exam, fetchExam]);

  // Cảnh báo nếu thí sinh định đóng tab hoặc tải lại trang khi đang thi.
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress') return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [exam]);

  const handleSelectOption = useCallback(
    async (questionIndex, selectedKey) => {
      if (!exam || exam.status !== 'in_progress' || submitting) return;

      const currentQuestion = exam.questions[questionIndex];
      if (!currentQuestion || currentQuestion.selectedKey === selectedKey) return;

      const previousKey = currentQuestion.selectedKey;
      const nextSeq = (saveSeqRef.current.get(questionIndex) || 0) + 1;
      saveSeqRef.current.set(questionIndex, nextSeq);

      // Cập nhật giao diện ngay để thí sinh chuyển câu mượt, sau đó đồng bộ về server.
      setExam((prev) => {
        if (!prev) return prev;
        const nextQuestions = prev.questions.map((q, idx) =>
          idx === questionIndex ? { ...q, selectedKey } : q
        );
        return { ...prev, questions: nextQuestions };
      });
      setSaveState('saving');
      setSaveError('');

      const requestPromise = api
        .patch(`/attempts/${attemptId}/answer`, { questionIndex, selectedKey })
        .then(({ data }) => {
          syncClockOffset(data.serverNow);
          if (saveSeqRef.current.get(questionIndex) === nextSeq) {
            setSaveState('saved');
          }
        })
        .catch((error) => {
          // Nếu server báo 409 kèm kết quả (hết giờ tự chấm hoặc đã nộp), chuyển thẳng sang kết quả.
          if (error.response?.status === 409 && error.response?.data?.result) {
            applySubmittedResult(error.response.data.result);
            return;
          }
          if (saveSeqRef.current.get(questionIndex) === nextSeq) {
            // Hoàn nguyên đáp án nếu server từ chối để tránh lệch dữ liệu thật.
            setExam((prev) => {
              if (!prev) return prev;
              const reverted = prev.questions.map((q, idx) =>
                idx === questionIndex ? { ...q, selectedKey: previousKey } : q
              );
              return { ...prev, questions: reverted };
            });
            setSaveState('error');
            setSaveError(
              error.response?.data?.message || 'Chưa lưu được đáp án. Vui lòng chọn lại.'
            );
          }
        })
        .finally(() => {
          if (pendingSavesRef.current.get(questionIndex) === requestPromise) {
            pendingSavesRef.current.delete(questionIndex);
          }
        });

      pendingSavesRef.current.set(questionIndex, requestPromise);
    },
    [attemptId, applySubmittedResult, exam, submitting, syncClockOffset]
  );

  // Phím tắt cho máy tính: mũi tên trái/phải chuyển câu, phím 1..4 chọn đáp án theo thứ tự hiển thị.
  useEffect(() => {
    if (!exam || exam.status !== 'in_progress' || showConfirmModal) return undefined;

    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setCurrentIndex((prev) => Math.min(exam.questions.length - 1, prev + 1));
      } else if (/^[1-6]$/.test(event.key)) {
        const optIdx = Number(event.key) - 1;
        const q = exam.questions[currentIndex];
        if (q && q.options[optIdx]) {
          event.preventDefault();
          handleSelectOption(currentIndex, q.options[optIdx].key);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, exam, handleSelectOption, showConfirmModal]);

  const toggleFlag = (index) => {
    setFlaggedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const answeredCount = useMemo(() => {
    if (!exam?.questions) return 0;
    return exam.questions.filter((q) => q.selectedKey !== null && q.selectedKey !== undefined).length;
  }, [exam]);

  // 1. Trạng thái đang tải đề
  if (loading) {
    return (
      <main className="exam-page">
        <div className="exam-shell">
          <section className="exam-card exam-state-card text-center" role="status">
            <Spinner animation="border" className="mb-3" aria-hidden="true" />
            <h1 className="h5 mb-2">Đang tải đề thi</h1>
            <p className="text-muted mb-0">
              Hệ thống đang lấy đề đã trộn và đồng bộ thời gian làm bài.
            </p>
          </section>
        </div>
      </main>
    );
  }

  // 2. Trạng thái lỗi hoặc không có câu hỏi
  if (loadError || !exam || !Array.isArray(exam.questions) || exam.questions.length === 0) {
    return (
      <main className="exam-page">
        <div className="exam-shell">
          <section className="exam-card exam-state-card">
            <h1 className="h4 mb-3">Không thể mở phòng thi</h1>
            <Alert variant="danger" className="mb-3">
              {loadError || 'Đề thi không có câu hỏi hợp lệ.'}
            </Alert>
            <div className="exam-result-actions">
              <Button variant="dark" onClick={fetchExam} className="exam-submit-btn">
                Thử tải lại
              </Button>
              <Button
                variant="outline-secondary"
                onClick={() => navigate(roleHome.candidate)}
                className="exam-nav-btn"
              >
                Quay về trang thí sinh
              </Button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  const totalQuestions = exam.questions.length;
  const examTitle = exam.examInfo?.title || 'Phòng thi sát hạch lý thuyết';
  const licenseLabel = exam.examInfo?.licenseTypeName || exam.examInfo?.licenseTypeCode || '';

  // 3. Trạng thái đã nộp bài: hiển thị tóm tắt kết quả ngay
  if (exam.status === 'submitted') {
    const result = exam.result || {
      score: 0,
      total: totalQuestions,
      passScore: exam.examInfo?.passScore ?? null,
      passed: false,
      missedCritical: false,
      submittedAt: exam.submittedAt,
      autoSubmitted: false,
    };
    const failReason = buildFailReason(result);

    return (
      <main className="exam-page">
        <div className="exam-shell">
          <section className="exam-card exam-state-card" aria-labelledby="exam-result-heading">
            <div className="exam-result-header">
              <div>
                <h1 id="exam-result-heading" className="exam-result-title">
                  Kết quả bài thi
                </h1>
                <p className="text-muted mb-0">
                  {examTitle}
                  {licenseLabel ? ` (${licenseLabel})` : ''}
                </p>
              </div>
              <span className={`exam-verdict ${result.passed ? 'is-passed' : 'is-failed'}`}>
                {result.passed ? 'KẾT LUẬN: ĐỖ' : 'KẾT LUẬN: TRƯỢT'}
              </span>
            </div>

            {result.failReason === 'tab_switch' ? (
              <Alert variant="danger" className="mb-3">
                Bài thi đã bị hệ thống tự động thu và đánh trượt do bạn rời khỏi tab phòng thi trong lúc làm bài. Kết quả đã được lưu lại cho quản trị viên kiểm tra.
              </Alert>
            ) : (
              result.autoSubmitted && (
                <Alert variant="warning" className="mb-3">
                  Đã hết thời gian làm bài. Hệ thống đã tự động nộp và chấm điểm bài thi của bạn.
                </Alert>
              )
            )}

            <dl className="exam-result-stats">
              <div className="exam-stat-box">
                <dt>Số câu trả lời đúng</dt>
                <dd>
                  {result.score} / {result.total}
                </dd>
              </div>
              <div className="exam-stat-box">
                <dt>Mức điểm yêu cầu</dt>
                <dd>
                  {result.passScore != null ? `${result.passScore} / ${result.total} câu` : 'Theo hạng bằng'}
                </dd>
              </div>
              <div className="exam-stat-box">
                <dt>Câu điểm liệt</dt>
                <dd className={result.missedCritical ? 'is-danger' : 'is-success'}>
                  {result.missedCritical ? 'Sai hoặc bỏ trống' : 'Đạt'}
                </dd>
              </div>
              <div className="exam-stat-box">
                <dt>Thời điểm nộp bài</dt>
                <dd>{formatDateTime(result.submittedAt)}</dd>
              </div>
            </dl>

            {failReason && (
              <Alert variant="danger" className="mb-3">
                <strong>Lý do trượt:</strong> {failReason}
              </Alert>
            )}

            <div className="exam-result-actions">
              {result.failReason !== 'absent' && (
                <Button
                  variant="outline-dark"
                  className="exam-submit-btn"
                  onClick={() => navigate(`/result/${attemptId}`)}
                >
                  Xem chi tiết bài làm
                </Button>
              )}
              <Button
                variant="dark"
                className="exam-submit-btn"
                onClick={() => navigate(roleHome.candidate)}
              >
                Quay về trang thí sinh
              </Button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  // 4. Trạng thái đang làm bài
  const currentQuestion = exam.questions[currentIndex];
  const unansweredCount = totalQuestions - answeredCount;
  const flaggedCount = flaggedIndices.size;
  const isCurrentFlagged = flaggedIndices.has(currentIndex);
  const isLowTime = remainingMs !== null && remainingMs <= LOW_TIME_SECONDS * 1000;
  const isLastQuestion = currentIndex === totalQuestions - 1;

  return (
    <main className="exam-page">
      <header className="exam-topbar">
        <div className="exam-topbar-inner">
          <div className="exam-topbar-meta">
            <h1 className="exam-topbar-title">
              {examTitle}
              {licenseLabel ? ` (${licenseLabel})` : ''}
            </h1>
            <div className="exam-topbar-sub">
              <span>
                Đã làm: <strong>{answeredCount}/{totalQuestions}</strong> câu
              </span>
              {saveState === 'saving' && (
                <span className="exam-save-status is-saving" role="status">
                  Đang lưu đáp án...
                </span>
              )}
              {saveState === 'saved' && (
                <span className="exam-save-status is-saved" role="status">
                  Đã lưu
                </span>
              )}
              {saveState === 'error' && (
                <span className="exam-save-status is-error" role="alert">
                  Lỗi lưu đáp án
                </span>
              )}
            </div>
          </div>

          <div className="exam-topbar-actions">
            <div
              className={`exam-timer ${isLowTime ? 'is-warning' : ''}`}
              role="timer"
              aria-live="off"
              aria-label={`Thời gian còn lại ${formatCountdown(remainingMs ?? 0)}`}
            >
              <span className="exam-timer-label">
                {isLowTime ? 'Sắp hết giờ' : 'Còn lại'}
              </span>
              <span className="exam-timer-value">{formatCountdown(remainingMs ?? 0)}</span>
            </div>

            <Button
              type="button"
              className="exam-submit-btn"
              disabled={submitting}
              onClick={() => {
                setSubmitError('');
                setShowConfirmModal(true);
              }}
            >
              {submitting ? 'Đang nộp...' : 'Nộp bài'}
            </Button>
          </div>
        </div>
      </header>

      <div className="exam-shell">
        <Alert variant="warning" className="mb-3 py-2">
          <strong>Quy chế phòng thi:</strong> Không chuyển sang tab khác hoặc thu nhỏ trình duyệt khi đang làm bài. Nếu rời khỏi tab phòng thi, hệ thống sẽ tự động thu bài và đánh trượt.
        </Alert>

        {(saveError || submitError) && (
          <Alert variant="danger" className="mb-3" dismissible onClose={() => {
            setSaveError('');
            setSubmitError('');
          }}>
            {submitError || saveError}
          </Alert>
        )}

        <div className="exam-workspace">
          {/* Cột chính: câu hỏi hiện tại và các đáp án */}
          <section className="exam-card exam-question-card" aria-labelledby="current-question-heading">
            <div className="exam-question-head">
              <h2 id="current-question-heading" className="exam-question-index">
                Câu {currentIndex + 1} / {totalQuestions}
              </h2>

              <button
                type="button"
                className={`exam-flag-btn ${isCurrentFlagged ? 'is-flagged' : ''}`}
                aria-pressed={isCurrentFlagged}
                onClick={() => toggleFlag(currentIndex)}
              >
                {isCurrentFlagged ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}
              </button>
            </div>

            <p className="exam-question-content">{currentQuestion.content}</p>

            {Array.isArray(currentQuestion.images) && currentQuestion.images.length > 0 && (
              <div className="exam-question-images">
                {currentQuestion.images.map((src, imgIdx) => (
                  <figure key={`${src}-${imgIdx}`} className="exam-question-image-wrap">
                    <img
                      src={src}
                      alt={`Hình minh họa cho câu ${currentIndex + 1}${
                        currentQuestion.images.length > 1 ? ` (ảnh ${imgIdx + 1})` : ''
                      }`}
                      className="exam-question-image"
                    />
                  </figure>
                ))}
              </div>
            )}

            <div
              className="exam-options"
              role="radiogroup"
              aria-label={`Các đáp án của câu ${currentIndex + 1}`}
            >
              {currentQuestion.options.map((opt, optIdx) => {
                const isSelected = currentQuestion.selectedKey === opt.key;
                const displayLetter = OPTION_LABELS[optIdx] || String(optIdx + 1);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`exam-option ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectOption(currentIndex, opt.key)}
                  >
                    <span className="exam-option-letter" aria-hidden="true">
                      {displayLetter}
                    </span>
                    <span className="exam-option-body">
                      <span className="exam-option-text">{opt.text}</span>
                      {isSelected && <span className="exam-option-state">Đang chọn</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="exam-question-footer">
              <Button
                type="button"
                variant="outline-secondary"
                className="exam-nav-btn"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              >
                Câu trước
              </Button>

              <p className="exam-shortcut-hint">
                Phím tắt: mũi tên trái/phải đổi câu, phím 1 đến {currentQuestion.options.length} chọn đáp án
              </p>

              {isLastQuestion ? (
                <Button
                  type="button"
                  className="exam-submit-btn exam-nav-btn"
                  disabled={submitting}
                  onClick={() => {
                    setSubmitError('');
                    setShowConfirmModal(true);
                  }}
                >
                  Nộp bài
                </Button>
              ) : (
                <Button
                  type="button"
                  className="exam-submit-btn exam-nav-btn"
                  onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
                >
                  Câu tiếp theo
                </Button>
              )}
            </div>
          </section>

          {/* Cột phụ: lưới chuyển nhanh giữa các câu hỏi */}
          <aside className="exam-card exam-nav-card" aria-label="Danh sách câu hỏi">
            <h2 className="exam-nav-title">Danh sách câu hỏi</h2>
            <p className="exam-nav-summary">
              Đã chọn {answeredCount}, chưa chọn {unansweredCount}
              {flaggedCount > 0 ? `, đánh dấu ${flaggedCount}` : ''}
            </p>

            <div className="exam-grid">
              {exam.questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = q.selectedKey !== null && q.selectedKey !== undefined;
                const isFlagged = flaggedIndices.has(idx);
                const stateLabel = [
                  `Câu ${idx + 1}`,
                  isAnswered ? 'đã chọn đáp án' : 'chưa chọn đáp án',
                  isFlagged ? 'đã đánh dấu xem lại' : '',
                ]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={stateLabel}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={[
                      'exam-grid-item',
                      isAnswered ? 'is-answered' : '',
                      isFlagged ? 'is-flagged' : '',
                      isCurrent ? 'is-current' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setCurrentIndex(idx)}
                  >
                    {idx + 1}
                    {isFlagged && <span className="exam-grid-flag-mark" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <div className="exam-legend" aria-hidden="true">
              <div className="exam-legend-item">
                <span className="exam-legend-swatch is-current" />
                <span>Đang xem</span>
              </div>
              <div className="exam-legend-item">
                <span className="exam-legend-swatch is-answered" />
                <span>Đã chọn</span>
              </div>
              <div className="exam-legend-item">
                <span className="exam-legend-swatch is-flagged" />
                <span>Đánh dấu</span>
              </div>
              <div className="exam-legend-item">
                <span className="exam-legend-swatch" />
                <span>Chưa chọn</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Hộp thoại xác nhận trước khi nộp bài */}
      <Modal
        show={showConfirmModal}
        onHide={() => !submitting && setShowConfirmModal(false)}
        centered
        keyboard={!submitting}
        backdrop={submitting ? 'static' : true}
      >
        <Modal.Header closeButton={!submitting}>
          <Modal.Title as="h2" className="h5 mb-0">
            Xác nhận nộp bài thi
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="mb-3">
            Bạn đã trả lời <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi.
          </p>

          {unansweredCount > 0 && (
            <Alert variant="warning" className="mb-3">
              Còn <strong>{unansweredCount}</strong> câu chưa chọn đáp án. Câu bỏ trống sẽ được tính là sai (nếu là câu điểm liệt sẽ bị trượt).
            </Alert>
          )}

          {flaggedCount > 0 && (
            <Alert variant="info" className="mb-3">
              Bạn đang đánh dấu <strong>{flaggedCount}</strong> câu để xem lại.
            </Alert>
          )}

          {submitError && (
            <Alert variant="danger" className="mb-0">
              {submitError}
            </Alert>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-secondary"
            className="exam-nav-btn"
            disabled={submitting}
            onClick={() => setShowConfirmModal(false)}
          >
            Tiếp tục làm bài
          </Button>
          <Button
            type="button"
            className="exam-submit-btn"
            disabled={submitting}
            onClick={() => handleSubmit({ auto: false })}
          >
            {submitting ? 'Đang chấm bài...' : 'Xác nhận nộp bài'}
          </Button>
        </Modal.Footer>
      </Modal>
    </main>
  );
}
