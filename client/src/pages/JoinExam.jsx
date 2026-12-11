// M3.4 - Trang JoinExam: nhập mã ca thi -> gọi POST /api/attempts/join -> chuyển sang phòng thi.
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Container, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import { roleHome } from '../authNavigation.js';
import './Candidate.css';

export default function JoinExam() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedAttemptId, setCompletedAttemptId] = useState(null);
  const [openEvents, setOpenEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get('/exam-events/my')
      .then(({ data }) => {
        if (active) {
          setOpenEvents((data ?? []).filter((ev) => ev.isJoinable));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingEvents(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function joinWithPayload(payload) {
    setSubmitting(true);
    setError('');
    setCompletedAttemptId(null);
    try {
      const { data } = await api.post('/attempts/join', payload);
      navigate(`/exam/${data.id}`);
    } catch (err) {
      const resData = err.response?.data;
      setError(resData?.message || 'Không thể vào phòng thi. Vui lòng kiểm tra lại mã ca thi.');
      if (err.response?.status === 409 && resData?.attemptId) {
        setCompletedAttemptId(resData.attemptId);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setError('Vui lòng nhập mã ca thi.');
      return;
    }
    joinWithPayload({ code: trimmed });
  }

  return (
    <main className="candidate-page">
      <Container fluid className="candidate-shell">
        <div className="mx-auto" style={{ maxWidth: '580px' }}>
          <Card className="candidate-panel mb-3">
            <Card.Header as="h1">Vào phòng thi bằng mã ca</Card.Header>
            <Card.Body>
              <p className="text-muted mb-3">
                Nhập mã ca thi đã được quản trị viên phân công cho bạn để nhận đề thi ngẫu nhiên và bắt đầu làm bài.
              </p>

              {error && (
                <Alert variant="danger" className="mb-3">
                  <div>{error}</div>
                  {completedAttemptId && (
                    <div className="mt-2">
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => navigate(`/exam/${completedAttemptId}`)}
                      >
                        Xem kết quả lượt thi
                      </Button>
                    </div>
                  )}
                </Alert>
              )}

              <Form onSubmit={handleSubmit}>
                <Form.Group controlId="join-exam-code" className="mb-3">
                  <Form.Label className="fw-semibold">Mã ca thi</Form.Label>
                  <Form.Control
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: CA8X2P"
                    maxLength={24}
                    autoFocus
                    disabled={submitting}
                  />
                </Form.Group>

                <div className="d-flex flex-wrap gap-2">
                  <Button type="submit" variant="success" className="candidate-join-btn" disabled={submitting}>
                    {submitting ? 'Đang tạo đề thi...' : 'Vào phòng thi'}
                  </Button>
                  <Button as={Link} to={roleHome.candidate} variant="outline-secondary" className="candidate-join-btn">
                    Quay về ca thi của tôi
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>

          {!loadingEvents && openEvents.length > 0 && (
            <Card className="candidate-panel">
              <Card.Header as="h2">Ca thi được phân công đang mở</Card.Header>
              <Card.Body className="d-grid gap-2">
                {openEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 border rounded bg-light"
                  >
                    <div>
                      <div className="fw-semibold">
                        {ev.title} <Badge bg="success">Đang mở</Badge>
                      </div>
                      <div className="small text-muted">
                        Mã ca: <code>{ev.code}</code>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="success"
                      disabled={submitting}
                      onClick={() => joinWithPayload({ eventId: ev.id })}
                    >
                      {ev.attempt?.status === 'in_progress' ? 'Tiếp tục làm bài' : 'Vào thi ngay'}
                    </Button>
                  </div>
                ))}
              </Card.Body>
            </Card>
          )}
          {loadingEvents && (
            <div className="text-center text-muted small py-2">
              <Spinner animation="border" size="sm" className="me-1" />
              Đang kiểm tra ca thi được phân công...
            </div>
          )}
        </div>
      </Container>
    </main>
  );
}
