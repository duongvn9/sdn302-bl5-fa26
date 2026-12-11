import { Button, Card } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import AdminPage from './AdminPage.jsx';

export default function Dashboard() {
  return (
    <AdminPage title="Tổng quan">
      <Card className="admin-surface">
        <Card.Header as="h2" className="admin-card-title">Quản lý tài khoản</Card.Header>
        <Card.Body>
          <Card.Text>Cấp tài khoản, đặt lại mật khẩu và quản lý quyền truy cập.</Card.Text>
          <Button as={Link} to="/admin/accounts" variant="success">Mở danh sách tài khoản</Button>
        </Card.Body>
      </Card>
    </AdminPage>
  );
}
