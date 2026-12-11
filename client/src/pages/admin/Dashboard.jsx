// Trang tổng quan quản trị: hiển thị số liệu tổng quan (M5.5) và lối tắt quản lý.
import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Row, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import api from '../../api/axios.js';
import AdminPage from './AdminPage.jsx';

const STATUS_LABEL = {
  scheduled: { text: 'Sắp mở', bg: 'secondary' },
  open: { text: 'Đang mở', bg: 'success' },
  closed: { text: 'Đã đóng', bg: 'dark' },
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    api
      .get('/stats/overview')
      .then((res) => {
        if (!ignore) setData(res.data);
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.response?.data?.message || 'Không tải được số liệu tổng quan.');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, []);

  const overview = data?.overview;
  const recentEvents = (data?.recentEvents || []).slice(0, 10);

  const statCards = overview
    ? [
        { label: 'Câu hỏi ngân hàng', value: overview.totalQuestions },
        { label: 'Thí sinh', value: overview.totalCandidates },
        { label: 'Kỳ thi', value: overview.totalEvents },
        { label: 'Lượt đã nộp', value: overview.totalSubmitted },
        { label: 'Tỉ lệ đỗ', value: `${overview.passRate}%` },
        { label: 'Điểm trung bình', value: overview.avgScore },
      ]
    : [];

  return (
    <AdminPage title="Tổng quan">
      {loading && (
        <div className="py-4 text-center">
          <Spinner animation="border" role="status" size="sm" className="me-2" />
          Đang tải thống kê...
        </div>
      )}

      {!loading && error && <Alert variant="danger">{error}</Alert>}

      {!loading && overview && (
        <>
          <Row className="g-3 mb-4">
            {statCards.map((item) => (
              <Col key={item.label} xs={6} md={4} lg={2}>
                <Card className="admin-surface h-100">
                  <Card.Body>
                    <div className="text-muted small mb-1">{item.label}</div>
                    <div className="fs-4 fw-bold">{item.value}</div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>

          <Card className="admin-surface mb-4">
            <Card.Header as="h2" className="admin-card-title">
              Kỳ thi gần đây
            </Card.Header>
            <Card.Body className="p-0">
              {recentEvents.length === 0 ? (
                <p className="text-muted p-3 mb-0">Chưa có kỳ thi nào.</p>
              ) : (
                <Table responsive hover className="admin-account-table mb-0 align-middle">
                  <colgroup>
                    <col style={{ width: '14%', minWidth: '96px' }} />
                    <col style={{ width: '42%', minWidth: '220px' }} />
                    <col style={{ width: '14%', minWidth: '96px' }} />
                    <col style={{ width: '15%', minWidth: '112px' }} />
                    <col style={{ width: '15%', minWidth: '120px' }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th
                        className="text-start py-3"
                        style={{ paddingInlineStart: 'var(--admin-card-inset, 24px)' }}
                      >
                        Mã
                      </th>
                      <th className="text-start py-3">Tên kỳ thi</th>
                      <th className="text-center py-3">Hạng</th>
                      <th className="text-center py-3">Trạng thái</th>
                      <th
                        className="text-center py-3"
                        style={{ paddingInlineEnd: 'var(--admin-card-inset, 24px)' }}
                      >
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentEvents.map((ev) => {
                      const st = STATUS_LABEL[ev.status] || { text: ev.status, bg: 'secondary' };
                      return (
                        <tr key={ev._id}>
                          <td
                            className="text-start fw-semibold py-3"
                            style={{ paddingInlineStart: 'var(--admin-card-inset, 24px)' }}
                          >
                            {ev.code}
                          </td>
                          <td className="text-start py-3">{ev.title}</td>
                          <td className="text-center py-3">
                            {ev.licenseType?.name || ev.licenseType?.code || '—'}
                          </td>
                          <td className="text-center py-3">
                            <Badge bg={st.bg}>{st.text}</Badge>
                          </td>
                          <td
                            className="text-center py-3"
                            style={{ paddingInlineEnd: 'var(--admin-card-inset, 24px)' }}
                          >
                            <Button
                              as={Link}
                              to={`/admin/scoreboard?eventId=${ev._id}`}
                              variant="outline-success"
                              size="sm"
                              className="px-3 rounded-2"
                            >
                              Bảng điểm
                            </Button>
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

      <Row className="g-3">
        <Col md={6}>
          <Card className="admin-surface h-100">
            <Card.Header as="h2" className="admin-card-title">
              Quản lý ca thi
            </Card.Header>
            <Card.Body>
              <Card.Text>
                Lên lịch ngày giờ và ca thi, phân công thí sinh vào ca, theo dõi kết quả và xử lý thí sinh vắng mặt.
              </Card.Text>
              <Button as={Link} to="/admin/exam-events" variant="success">
                Mở quản lý ca thi
              </Button>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="admin-surface h-100">
            <Card.Header as="h2" className="admin-card-title">
              Quản lý tài khoản
            </Card.Header>
            <Card.Body>
              <Card.Text>
                Cấp tài khoản, đặt lại mật khẩu và quản lý quyền truy cập cho thí sinh và quản trị viên.
              </Card.Text>
              <Button as={Link} to="/admin/accounts" variant="success">
                Mở danh sách tài khoản
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </AdminPage>
  );
}
