import { Button, Card, Col, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import AdminPage from './AdminPage.jsx';

export default function Dashboard() {
  return (
    <AdminPage title="Tổng quan">
      <Row className="g-3">
        <Col md={6}>
          <Card className="admin-surface h-100">
            <Card.Header as="h2" className="admin-card-title">Quản lý ca thi</Card.Header>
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
            <Card.Header as="h2" className="admin-card-title">Quản lý tài khoản</Card.Header>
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
