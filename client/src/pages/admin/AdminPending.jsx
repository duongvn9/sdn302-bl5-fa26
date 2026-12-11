import { Card } from 'react-bootstrap';

export default function AdminPending({ title, description }) {
  return (
    <>
      <header className="admin-page-heading">
        <h1>{title}</h1>
      </header>
      <Card className="admin-surface admin-pending">
        <div><span className="admin-status">Đang phát triển</span></div>
        <p>{description}</p>
      </Card>
    </>
  );
}
