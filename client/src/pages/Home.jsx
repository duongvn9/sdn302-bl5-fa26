import { Card, Container } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext.jsx';
import './Candidate.css';

export default function Home() {
  const { user } = useAuth();
  const contactEmail = user.email?.endsWith('@accounts.driveready.invalid') ? null : user.email;
  const fields = [
    ['Họ và tên', user.fullName],
    ['Tên đăng nhập', user.username],
    ['Email', contactEmail],
    ['Số điện thoại', user.phoneNumber],
  ];

  return (
    <main className="candidate-page">
      <Container fluid className="candidate-shell">
        <header className="candidate-welcome">
          <div className="candidate-welcome-copy">
            <h1>Trang thí sinh</h1>
            <p>Xin chào, <strong>{user.givenName || user.fullName}</strong>.</p>
          </div>
          <div className="candidate-welcome-image" aria-hidden="true" />
        </header>

        <div className="candidate-panels">
          <Card as="section" className="candidate-panel" aria-labelledby="candidate-exam-title">
            <Card.Header as="h2" id="candidate-exam-title">Vào thi</Card.Header>
            <Card.Body>
              <span className="candidate-exam-status">Chưa sẵn sàng</span>
              <Card.Text className="candidate-exam-note">
                Bạn sẽ dùng mã do quản trị viên cung cấp để vào phòng thi khi tính năng được mở.
              </Card.Text>
            </Card.Body>
          </Card>

          <Card as="section" className="candidate-panel" aria-labelledby="candidate-account-title">
            <Card.Header as="h2" id="candidate-account-title">Thông tin tài khoản</Card.Header>
            <Card.Body>
              <dl className="candidate-account-fields">
                {fields.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd className={value ? undefined : 'candidate-field-empty'}>{value || 'Chưa cập nhật'}</dd>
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
