import { Card } from 'react-bootstrap';
import AdminPage from './AdminPage.jsx';

export default function AdminPending({ title, description }) {
  return (
    <AdminPage title={title}>
      <Card className="admin-surface">
        <Card.Header>
          <span className="admin-status">Đang phát triển</span>
        </Card.Header>
        <Card.Body>
          <Card.Text className="text-body-secondary">{description}</Card.Text>
        </Card.Body>
      </Card>
    </AdminPage>
  );
}
