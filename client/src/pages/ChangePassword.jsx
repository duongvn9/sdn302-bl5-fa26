import { useState } from 'react';
import { Alert, Button, Card, Container, Form } from 'react-bootstrap';
import { Navigate } from 'react-router-dom';
import { roleHome } from '../authNavigation.js';
import PasswordChecks, { passwordChecks } from '../components/PasswordChecks.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ChangePassword() {
  const { user, loading, changePassword, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const checks = passwordChecks(password, confirmation);
  const valid = checks.every(({ passed }) => passed);
  const inputType = showPassword ? 'text' : 'password';

  if (loading) {
    return <p className="text-center mt-4" role="status">Đang khôi phục phiên đăng nhập…</p>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to={roleHome[user.role]} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await changePassword(password);
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể đổi mật khẩu. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="bg-body-tertiary min-vh-100 d-flex align-items-center">
      <Container className="py-4" style={{ maxWidth: 560 }}>
        <Card className="border-0 shadow-sm">
          <Card.Body className="p-4 p-md-5">
            <h1 className="h3 mb-2">Đổi mật khẩu tạm</h1>
            <p className="text-body-secondary">Tạo mật khẩu mới để tiếp tục sử dụng DriveReady.</p>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form onSubmit={handleSubmit} aria-busy={submitting}>
              <Form.Group className="mb-3" controlId="new-password">
                <Form.Label>Mật khẩu mới</Form.Label>
                <Form.Control name="password" type={inputType} autoComplete="new-password" required
                  value={password} onChange={(event) => setPassword(event.target.value)}
                  aria-describedby="new-password-checks" />
              </Form.Group>
              <Form.Group controlId="confirm-password">
                <Form.Label>Xác nhận mật khẩu mới</Form.Label>
                <Form.Control name="confirmation" type={inputType} autoComplete="new-password" required
                  value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
                  aria-describedby="new-password-checks" />
              </Form.Group>
              <Form.Check id="show-new-password" className="mt-2" label="Hiện mật khẩu"
                checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
              <PasswordChecks id="new-password-checks" checks={checks} />
              <div className="d-flex flex-wrap justify-content-between gap-2 mt-4">
                <Button type="button" variant="outline-secondary" onClick={logout} disabled={submitting}>Đăng xuất</Button>
                <Button type="submit" variant="success" disabled={!valid || submitting}>
                  {submitting ? 'Đang lưu…' : 'Đổi mật khẩu'}
                </Button>
              </div>
            </Form>
          </Card.Body>
        </Card>
      </Container>
    </main>
  );
}
