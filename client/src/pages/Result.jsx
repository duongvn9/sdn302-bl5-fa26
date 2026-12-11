// Trang xem kết quả chi tiết của một lượt thi (M5.4) — phân trang từng câu kiểu quiz.
import { useEffect, useMemo, useState } from 'react';
import { Alert, Container, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import api from '../api/axios.js';
import { roleHome } from '../authNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import './Result.css';

const formatDateTime = (v) => (v ? new Date(v).toLocaleString('vi-VN') : 'Chưa có');

function StatusIcon({ isCorrect }) {
  const path = isCorrect ? 'M20 6 9 17l-5-5' : 'M18 6 6 18M6 6l12 12';
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Xác định màu nền và nhãn cho từng đáp án (tránh trùng nhãn khi chọn đúng).
function getOptionMeta(optKey, q) {
  if (q.isCorrect && optKey === q.correctKey) {
    return { className: 'result-option is-correct', badgeText: 'Bạn chọn · Đúng', badgeClass: 'is-correct' };
  }
  if (!q.isCorrect && optKey === q.correctKey) {
    return { className: 'result-option is-correct', badgeText: 'Đáp án đúng', badgeClass: 'is-correct' };
  }
  if (!q.isCorrect && optKey === q.selectedKey) {
    return { className: 'result-option is-wrong-selected', badgeText: 'Bạn đã chọn', badgeClass: 'is-wrong' };
  }
  return { className: 'result-option', badgeText: null, badgeClass: '' };
}

function getExplanationNote(q) {
  const base = q.selectedKey
    ? q.isCorrect
      ? 'Bạn đã chọn chính xác đáp án của câu này.'
      : 'Đáp án bạn chọn chưa khớp với đáp án đúng trong bộ đề.'
    : 'Bạn đã bỏ trống câu hỏi này khi nộp bài.';
  return q.isCritical
    ? `${base} Lưu ý: đây là câu điểm liệt, làm sai hoặc bỏ trống sẽ không đạt kỳ thi.`
    : base;
}

export default function Result() {
  const { attemptId } = useParams();
  const { user } = useAuth();
  const [attempt, setAttempt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'correct' | 'incorrect' | 'critical'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [expandedExplain, setExpandedExplain] = useState({});

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');

    api
      .get(`/attempts/${attemptId}/result`)
      .then(({ data }) => {
        if (ignore) return;
        setAttempt(data.attempt);
        setFilter('all');
        setCurrentIndex(0);
        setExpandedExplain({});
      })
      .catch((err) => {
        if (!ignore) setError(err.response?.data?.message || 'Không tải được kết quả bài thi.');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [attemptId]);

  const questions = useMemo(
    () => (attempt?.questions || []).map((q, idx) => ({ ...q, orderNumber: idx + 1 })),
    [attempt]
  );

  const counts = useMemo(() => {
    const correct = questions.filter((q) => q.isCorrect).length;
    return {
      all: questions.length,
      correct,
      incorrect: questions.length - correct,
      critical: questions.filter((q) => q.isCritical).length,
    };
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    if (filter === 'correct') return questions.filter((q) => q.isCorrect);
    if (filter === 'incorrect') return questions.filter((q) => !q.isCorrect);
    if (filter === 'critical') return questions.filter((q) => q.isCritical);
    return questions;
  }, [questions, filter]);

  const safeIndex = Math.min(currentIndex, Math.max(0, filteredQuestions.length - 1));
  const current = filteredQuestions[safeIndex] || null;
  const backTo = user?.role === 'admin' ? '/admin/scoreboard' : roleHome.candidate;
  const scorePercent = attempt?.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;

  const summaryStats = attempt
    ? [
        { label: 'Số câu đúng', value: `${attempt.score} câu`, cls: 'is-correct' },
        { label: 'Số câu sai / bỏ trống', value: `${Math.max(0, attempt.total - attempt.score)} câu`, cls: 'is-wrong' },
        { label: 'Điểm đạt tối thiểu', value: `${attempt.passScore}/${attempt.total}`, cls: '' },
      ]
    : [];

  const failNotice = !attempt || attempt.passed
    ? null
    : attempt.failReason === 'tab_switch'
      ? 'Bài thi không đạt do thoát khỏi tab thi trong lúc làm bài.'
      : attempt.failReason === 'absent'
        ? 'Bài thi không đạt do vắng mặt trong ca thi được phân công.'
        : attempt.missedCritical
          ? 'Bài thi không đạt do làm sai hoặc bỏ trống câu điểm liệt.'
          : null;

  return (
    <main className="result-page">
      <Container fluid className="result-shell">
        <div className="result-topbar">
          <h1 className="result-title">Kết quả bài thi</h1>
          <Link to={backTo} className="result-back-btn">Quay lại</Link>
        </div>

        {loading && (
          <div className="text-center py-5">
            <Spinner animation="border" role="status" />
            <p className="text-muted mt-2 mb-0">Đang tải kết quả...</p>
          </div>
        )}

        {!loading && error && <Alert variant="danger">{error}</Alert>}

        {!loading && attempt && (
          <>
            <section className="result-summary-card" aria-label="Tóm tắt kết quả bài thi">
              <div className="result-summary-main">
                <div>
                  <div className="result-event-heading">
                    <h2>{attempt.event?.title || 'Kỳ thi sát hạch'}</h2>
                    {attempt.event?.code && <span className="result-code-pill">{attempt.event.code}</span>}
                  </div>
                  <div className="result-meta-grid">
                    <span>Thí sinh: <strong>{attempt.candidate?.fullName || attempt.candidate?.username}</strong></span>
                    {attempt.event?.licenseType?.name && (
                      <span>Hạng: <strong>{attempt.event.licenseType.name}</strong></span>
                    )}
                    <span>Nộp bài: <strong>{formatDateTime(attempt.submittedAt)}</strong></span>
                  </div>
                </div>

                <div className="result-score-box">
                  <div className="result-score-value">{attempt.score}<span>/{attempt.total}</span></div>
                  <span className={`result-status-pill ${attempt.passed ? 'is-pass' : 'is-fail'}`}>
                    <StatusIcon isCorrect={attempt.passed} />
                    {attempt.passed ? 'ĐỖ' : 'TRƯỢT'}
                  </span>
                </div>
              </div>

              <div className="result-progress-wrap">
                <div className="result-progress-track" aria-hidden="true">
                  <div
                    className={`result-progress-fill ${attempt.passed ? 'is-pass' : 'is-fail'}`}
                    style={{ width: `${scorePercent}%` }}
                  />
                </div>
              </div>

              <div className="result-stats-row">
                {summaryStats.map((s) => (
                  <div key={s.label} className="result-stat-item">
                    <div className="result-stat-label">{s.label}</div>
                    <div className={`result-stat-val ${s.cls}`}>{s.value}</div>
                  </div>
                ))}
              </div>

              {failNotice && (
                <div className="result-critical-alert">{failNotice}</div>
              )}
            </section>

            {questions.length === 0 ? (
              <div className="result-question-card p-4 text-center text-muted">
                Thí sinh vắng mặt trong ca thi, chưa có dữ liệu bài làm.
              </div>
            ) : (
              <>
                <div className="result-toolbar">
                  <div className="result-filters" role="group" aria-label="Lọc câu hỏi">
                    {[
                      ['all', `Tất cả (${counts.all})`],
                      ['correct', `Đúng (${counts.correct})`],
                      ['incorrect', `Sai (${counts.incorrect})`],
                      ['critical', `Câu điểm liệt (${counts.critical})`],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`result-filter-btn ${filter === key ? 'is-active' : ''}`}
                        onClick={() => {
                          setFilter(key);
                          setCurrentIndex(0);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {current && (
                    <div className="result-page-indicator">
                      {filter === 'all'
                        ? `Đang xem Câu ${current.orderNumber}/${filteredQuestions.length}`
                        : `Đang xem Câu ${current.orderNumber} (${safeIndex + 1}/${filteredQuestions.length} trong mục lọc)`}
                    </div>
                  )}
                </div>

                {filteredQuestions.length === 0 ? (
                  <div className="result-question-card p-4 text-center text-muted">
                    Không có câu hỏi nào thuộc mục lọc này.
                  </div>
                ) : (
                  <div className="result-quiz-layout">
                    {current && (
                      <article className="result-question-card">
                        <div className="result-question-header">
                          <div className="result-question-title">
                            <span>Câu {current.orderNumber}</span>
                            {current.isCritical && <span className="result-critical-tag">Câu điểm liệt</span>}
                          </div>
                          <span className={`result-question-status ${current.isCorrect ? 'is-correct' : 'is-incorrect'}`}>
                            <StatusIcon isCorrect={current.isCorrect} />
                            {current.isCorrect ? 'Chính xác' : 'Chưa chính xác'}
                          </span>
                        </div>

                        <div className="result-question-body">
                          <p className="result-question-content">{current.content}</p>

                          {current.images?.length > 0 && (
                            <div className="result-question-images">
                              {current.images.map((src) => (
                                <img key={src} src={src} alt={`Hình minh họa câu ${current.orderNumber}`} />
                              ))}
                            </div>
                          )}

                          <div className="result-options">
                            {current.options.map((opt) => {
                              const { className, badgeText, badgeClass } = getOptionMeta(opt.key, current);
                              return (
                                <div key={opt.key} className={className}>
                                  <span>{opt.text}</span>
                                  {badgeText && <span className={`result-option-badge ${badgeClass}`}>{badgeText}</span>}
                                </div>
                              );
                            })}
                          </div>

                          <div className="result-explain-wrap">
                            <button
                              type="button"
                              className="result-explain-toggle"
                              aria-expanded={Boolean(expandedExplain[current.orderNumber])}
                              onClick={() =>
                                setExpandedExplain((prev) => ({
                                  ...prev,
                                  [current.orderNumber]: !prev[current.orderNumber],
                                }))
                              }
                            >
                              {expandedExplain[current.orderNumber] ? 'Ẩn giải thích' : 'Xem giải thích'}
                            </button>

                            {expandedExplain[current.orderNumber] && (
                              <div className="result-explain-box">
                                {current.explanation ? (
                                  <p className="mb-0">{current.explanation}</p>
                                ) : (
                                  <>
                                    <p className="mb-1">
                                      <strong>Đáp án đúng:</strong>{' '}
                                      {current.options.find((o) => o.key === current.correctKey)?.text}
                                    </p>
                                    <p className="mb-0 text-muted">{getExplanationNote(current)}</p>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="result-question-footer">
                          <button
                            type="button"
                            className="result-nav-btn"
                            disabled={safeIndex === 0}
                            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                          >
                            ← Câu trước
                          </button>
                          <button
                            type="button"
                            className="result-nav-btn"
                            disabled={safeIndex >= filteredQuestions.length - 1}
                            onClick={() => setCurrentIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                          >
                            Câu tiếp →
                          </button>
                        </div>
                      </article>
                    )}

                    <aside className="result-navigator-card" aria-label="Danh sách câu hỏi">
                      <h2 className="result-navigator-title">Danh sách câu hỏi</h2>
                      <div className="result-navigator-grid">
                        {filteredQuestions.map((q, idx) => (
                          <button
                            key={q.orderNumber}
                            type="button"
                            className={`result-num-btn ${q.isCorrect ? 'is-correct' : 'is-incorrect'} ${
                              idx === safeIndex ? 'is-current' : ''
                            }`}
                            onClick={() => setCurrentIndex(idx)}
                            aria-label={`Câu ${q.orderNumber}`}
                            aria-current={idx === safeIndex ? 'step' : undefined}
                          >
                            {q.orderNumber}
                            {q.isCritical && <span className="result-num-dot" title="Câu điểm liệt" />}
                          </button>
                        ))}
                      </div>
                      <div className="result-navigator-legend">
                        <span className="result-legend-item"><span className="result-legend-swatch is-correct" />Chính xác</span>
                        <span className="result-legend-item"><span className="result-legend-swatch is-incorrect" />Chưa chính xác</span>
                        <span className="result-legend-item"><span className="result-legend-swatch is-critical" />Điểm liệt</span>
                      </div>
                    </aside>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Container>
    </main>
  );
}
