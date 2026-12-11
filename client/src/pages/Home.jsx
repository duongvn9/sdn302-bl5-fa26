import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Container, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { useAuth } from '../context/AuthContext.jsx';
import './Candidate.css';

const SHIFT_NAMES = {
  morning: 'Ca sáng',
  afternoon: 'Ca chiều',
  evening: 'Ca tối',
  custom: 'Ca theo lịch',
};

function formatShiftWindow(startAt, endAt) {
  const s = new Date(startAt);
  const e = new Date(endAt);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const dateFmt = { day: '2-digit', month: '2-digit', year: 'numeric' };
  const timeFmt = { hour: '2-digit', minute: '2-digit' };
  return `${s.toLocaleDateString('vi-VN', dateFmt)} · ${s.toLocaleTimeString(
    'vi-VN',
    timeFmt
  )} - ${e.toLocaleTimeString('vi-VN', timeFmt)}`;
}

function describeAttemptOutcome(ev) {
  const att = ev.attempt;
  if (ev.absenceResolution === 'reassigned') {
    return {
      variant: 'info',
      label: `Đã được chuyển sang ca: ${ev.reassignedToEvent?.title || 'Ca thi mới'}`,
    };
  }
  if (ev.absenceResolution === 'absent_failed' || att?.failReason === 'absent') {
    return {
      variant: 'danger',
      label: 'Kết quả: TRƯỢT (Vắng mặt trong ca thi)',
    };
  }
  if (!att || att.status !== 'submitted') return null;

  if (att.passed) {
    return {
      variant: 'success',
      label: `Kết quả: ĐỖ (${att.score}/${att.total} câu)`,
    };
  }
  if (att.failReason === 'tab_switch') {
    return {
      variant: 'danger',
      label: `Kết quả: TRƯỢT (${att.score}/${att.total} câu, vi phạm thoát tab làm bài)`,
    };
  }
  if (att.missedCritical) {
    return {
      variant: 'danger',
      label: `Kết quả: TRƯỢT (${att.score}/${att.total} câu, sai câu điểm liệt)`,
    };
  }
  return {
    variant: 'danger',
    label: `Kết quả: TRƯỢT (${att.score}/${att.total} câu)`,
  };
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [joiningId, setJoiningId] = useState(null);

  const contactEmail = user.email?.endsWith('@accounts.driveready.invalid') ? null : user.email;
  const fields = [
    ['Họ và tên', user.fullName],
    ['Tên đăng nhập', user.username],
    ['Email', contactEmail],
    ['Số điện thoại', user.phoneNumber],
  ];

  const loadMyShifts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/exam-events/my');
      setShifts(data ?? []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không tải được lịch thi được phân công.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyShifts();
  }, [loadMyShifts]);

  async function handleJoinShift(ev) {
    setJoiningId(ev.id);
    setError('');
    try {
      const { data } = await api.post('/attempts/join', { eventId: ev.id });
      navigate(`/exam/${data.id}`);
    } catch (err) {
      const resData = err.response?.data;
      if (err.response?.status === 409 && resData?.attemptId) {
        navigate(`/exam/${resData.attemptId}`);
        return;
      }
      setError(resData?.message || 'Không thể vào phòng thi lúc này.');
      loadMyShifts();
    } finally {
      setJoiningId(null);
    }
  }

  return (
    <main className="candidate-page">
      <Container fluid className="candidate-shell">
        <header className="candidate-welcome">
          <div className="candidate-welcome-copy">
            <h1>Trang thí sinh</h1>
            <p>
              Xin chào, <strong>{user.givenName || user.fullName}</strong>. Kiểm tra ca thi được phân công bên dưới để vào làm bài đúng giờ.
            </p>
          </div>
          <div className="candidate-welcome-image" aria-hidden="true" />
        </header>

        {error && (
          <Alert variant="danger" dismissible onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        <div className="candidate-panels">
          <Card as="section" className="candidate-panel" aria-labelledby="candidate-exam-title">
            <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <h2 className="h6 mb-0 fw-bold" id="candidate-exam-title">
                Ca thi được phân công
              </h2>
              <div className="d-flex gap-2">
                <Button size="sm" variant="outline-secondary" onClick={loadMyShifts} disabled={loading}>
                  Làm mới
                </Button>
                <Button as={Link} to="/join" size="sm" variant="outline-success">
                  Nhập mã ca
                </Button>
              </div>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <div className="text-muted py-2" role="status">
                  <Spinner animation="border" size="sm" className="me-2" />
                  Đang tải lịch ca thi của bạn...
                </div>
              ) : shifts.length === 0 ? (
                <>
                  <span className="candidate-exam-status">Chưa có lịch phân công</span>
                  <Card.Text className="candidate-exam-note">
                    Hiện bạn chưa được phân công vào ca thi nào. Khi quản trị viên xếp lịch, ca thi sẽ tự động hiển thị tại đây và tự mở đúng giờ hẹn.
                  </Card.Text>
                </>
              ) : (
                <div className="d-grid gap-3">
                  {shifts.map((ev) => {
                    const outcome = describeAttemptOutcome(ev);
                    return (
                      <div key={ev.id} className="candidate-shift-item">
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-1">
                          <div>
                            <div className="fw-bold">{ev.title}</div>
                            <div className="small text-muted">
                              {SHIFT_NAMES[ev.shift] || 'Ca thi'} · {formatShiftWindow(ev.startAt, ev.endAt)}
                            </div>
                            <div className="small text-muted">
                              Mã ca: <code>{ev.code}</code> · {ev.licenseType?.name || 'Hạng B'} (
                              {ev.licenseType?.numQuestions ?? 30} câu / {ev.licenseType?.durationMinutes ?? 20} phút)
                            </div>
                          </div>
                          <div>
                            {ev.status === 'open' && <Badge bg="success">Đang mở</Badge>}
                            {ev.status === 'scheduled' && <Badge bg="primary">Sắp diễn ra</Badge>}
                            {ev.status === 'closed' && <Badge bg="secondary">Đã đóng</Badge>}
                          </div>
                        </div>

                        {outcome && (
                          <div className={`small fw-semibold mt-2 text-${outcome.variant}`}>
                            {outcome.label}
                          </div>
                        )}

                        <div className="mt-2 d-flex flex-wrap gap-2">
                          {ev.isJoinable && (
                            <Button
                              size="sm"
                              variant="success"
                              className="candidate-join-btn"
                              disabled={joiningId === ev.id}
                              onClick={() => handleJoinShift(ev)}
                            >
                              {joiningId === ev.id
                                ? 'Đang mở đề...'
                                : ev.attempt?.status === 'in_progress'
                                ? 'Tiếp tục làm bài'
                                : 'Vào làm bài ngay'}
                            </Button>
                          )}

                          {ev.attempt?.status === 'submitted' && ev.attempt?.failReason !== 'absent' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline-success"
                                onClick={() => navigate(`/result/${ev.attempt.id}`)}
                              >
                                Xem chi tiết bài làm
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => navigate(`/exam/${ev.attempt.id}`)}
                              >
                                Xem tóm tắt kết quả
                              </Button>
                            </>
                          )}

                          {ev.status === 'scheduled' && !ev.absenceResolution && (
                            <span className="small text-muted">
                              Ca thi sẽ tự động kích hoạt khi đến giờ bắt đầu.
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card.Body>
          </Card>

          <Card as="section" className="candidate-panel" aria-labelledby="candidate-account-title">
            <Card.Header as="h2" id="candidate-account-title">
              Thông tin tài khoản
            </Card.Header>
            <Card.Body>
              <dl className="candidate-account-fields">
                {fields.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className={value ? undefined : 'candidate-field-empty'}>
                      {value || 'Chưa cập nhật'}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card.Body>
          </Card>
        </div>
      </Container>
    </main>
  );
}
