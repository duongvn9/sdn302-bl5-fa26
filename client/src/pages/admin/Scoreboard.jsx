// Trang bảng điểm & thống kê theo kỳ thi cho admin (M5.5).
// Trang bảng điểm & thống kê theo kỳ thi cho admin (M5.5).
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN');
}

function getFailReasonTag(row) {
  if (row.passed) return null;
  if (row.failReason === 'absent') return 'Vắng thi';
  if (row.failReason === 'tab_switch') return 'Rời tab';
  if (row.missedCritical) return 'Điểm liệt';
  return null;
}

export default function Scoreboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(searchParams.get('eventId') || '');
  const [loadingEvents, setLoadingEvents] = useState(true);

  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState('');

  // Lấy danh sách kỳ thi từ API overview để admin chọn kỳ thi xem bảng điểm.
  useEffect(() => {
    let ignore = false;
    api
      .get('/stats/overview')
      .then(({ data }) => {
        if (ignore) return;
        const list = data.recentEvents || [];
        setEvents(list);
        if (!selectedEventId && list.length > 0) {
          setSelectedEventId(list[0]._id);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.response?.data?.message || 'Không tải được danh sách kỳ thi.');
        }
      })
      .finally(() => {
        if (!ignore) setLoadingEvents(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  // Khi đổi kỳ thi -> gọi API bảng điểm theo eventId.
  useEffect(() => {
    if (!selectedEventId) return;
    let ignore = false;
    setLoadingReport(true);
    setError('');

    api
      .get(`/stats/events/${selectedEventId}`)
      .then(({ data }) => {
        if (!ignore) setReport(data);
      })
      .catch((err) => {
        if (!ignore) {
          setReport(null);
          setError(err.response?.data?.message || 'Không tải được bảng điểm kỳ thi.');
        }
      })
      .finally(() => {
        if (!ignore) setLoadingReport(false);
      });

    return () => {
      ignore = true;
    };
  }, [selectedEventId]);

  function handleSelectEvent(e) {
    const nextId = e.target.value;
    setSelectedEventId(nextId);
    if (nextId) setSearchParams({ eventId: nextId });
    else setSearchParams({});
  }

  const summary = report?.summary;
  const scoreboard = report?.scoreboard || [];

  return (
    <AdminPage title="Kết quả & thống kê">
      <Card className="admin-surface mb-4">
        <Card.Body>
          <Form.Group controlId="scoreboard-event-select">
            <Form.Label className="fw-medium">Chọn kỳ thi</Form.Label>
            {loadingEvents ? (
              <div className="text-muted small">Đang tải danh sách kỳ thi...</div>
            ) : events.length === 0 ? (
              <div className="text-muted small">Chưa có kỳ thi nào trong hệ thống.</div>
            ) : (
              <Form.Select value={selectedEventId} onChange={handleSelectEvent}>
                {events.map((ev) => (
                  <option key={ev._id} value={ev._id}>
                    [{ev.code}] {ev.title}
                  </option>
                ))}
              </Form.Select>
            )}
          </Form.Group>
        </Card.Body>
      </Card>

      {error && <Alert variant="danger">{error}</Alert>}

      {loadingReport && (
        <div className="py-4 text-center">
          <Spinner animation="border" role="status" size="sm" className="me-2" />
          Đang tải bảng điểm...
        </div>
      )}

      {!loadingReport && report && summary && (
        <>
          <Row className="g-3 mb-4">
            <Col xs={6} md={3}>
              <Card className="admin-surface h-100">
                <Card.Body>
                  <div className="text-muted small mb-1">Số lượt đã nộp</div>
                  <div className="fs-4 fw-bold">{summary.totalSubmitted}</div>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="admin-surface h-100">
                <Card.Body>
                  <div className="text-muted small mb-1">Đỗ / Trượt</div>
                  <div className="fs-4 fw-bold">
                    <span className="text-success">{summary.passedCount}</span> /{' '}
                    <span className="text-danger">{summary.failedCount}</span>
                  </div>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="admin-surface h-100">
                <Card.Body>
                  <div className="text-muted small mb-1">Tỉ lệ đỗ</div>
                  <div className="fs-4 fw-bold">{summary.passRate}%</div>
                </Card.Body>
              </Card>
            </Col>
            <Col xs={6} md={3}>
              <Card className="admin-surface h-100">
                <Card.Body>
                  <div className="text-muted small mb-1">Điểm TB (Thấp / Cao)</div>
                  <div className="fs-4 fw-bold">
                    {summary.avgScore}{' '}
                    <span className="fs-6 fw-normal text-muted">
                      ({summary.minScore} – {summary.maxScore})
                    </span>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card className="admin-surface">
            <Card.Header as="h2" className="admin-card-title">
              Bảng điểm thí sinh — {report.event?.title}
            </Card.Header>
            <Card.Body className="p-0">
              {scoreboard.length === 0 ? (
                <p className="text-muted p-3 mb-0">Chưa có thí sinh nào nộp bài ở kỳ thi này.</p>
              ) : (
                <Table responsive hover className="admin-account-table mb-0 align-middle">
                  <colgroup>
                    <col style={{ width: '7%', minWidth: '56px' }} />
                    <col style={{ width: '23%', minWidth: '160px' }} />
                    <col style={{ width: '16%', minWidth: '110px' }} />
                    <col style={{ width: '10%', minWidth: '84px' }} />
                    <col style={{ width: '12%', minWidth: '96px' }} />
                    <col style={{ width: '18%', minWidth: '150px' }} />
                    <col style={{ width: '14%', minWidth: '110px' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th
                        className="text-start py-3"
                        style={{ paddingInlineStart: 'var(--admin-card-inset, 24px)' }}
                      >
                        STT
                      </th>
                      <th className="text-start py-3">Họ và tên</th>
                      <th className="text-start py-3">Tài khoản</th>
                      <th className="text-center py-3">Điểm</th>
                      <th className="text-center py-3">Kết quả</th>
                      <th className="text-center py-3">Thời gian nộp</th>
                      <th
                        className="text-center py-3"
                        style={{ paddingInlineEnd: 'var(--admin-card-inset, 24px)' }}
                      >
                        Chi tiết
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {scoreboard.map((row, idx) => {
                      const failTag = getFailReasonTag(row);
                      return (
                        <tr key={row.attemptId}>
                          <td
                            className="text-start py-3"
                            style={{ paddingInlineStart: 'var(--admin-card-inset, 24px)' }}
                          >
                            {idx + 1}
                          </td>
                          <td className="text-start py-3">{row.candidate?.fullName || '—'}</td>
                          <td className="text-start fw-semibold py-3">
                            {row.candidate?.username || '—'}
                          </td>
                          <td className="text-center py-3">
                            <strong>
                              {row.score}/{row.totalQuestions}
                            </strong>
                          </td>
                          <td className="text-center py-3">
                            <div className="d-inline-flex flex-column align-items-center gap-1">
                              <Badge bg={row.passed ? 'success' : 'danger'}>
                                {row.passed ? 'ĐỖ' : 'TRƯỢT'}
                              </Badge>
                              {failTag && <span className="text-muted small">{failTag}</span>}
                            </div>
                          </td>
                          <td className="text-center py-3">{formatDateTime(row.submittedAt)}</td>
                          <td
                            className="text-center py-3"
                            style={{ paddingInlineEnd: 'var(--admin-card-inset, 24px)' }}
                          >
                            {row.failReason === 'absent' ? (
                              <span className="text-muted small">Không có bài</span>
                            ) : (
                              <Button
                                as={Link}
                                to={`/admin/scoreboard/${row.attemptId}`}
                                variant="outline-secondary"
                                size="sm"
                                className="px-3 rounded-2"
                              >
                                Xem bài
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </>
      )}
    </AdminPage>
  );
}
