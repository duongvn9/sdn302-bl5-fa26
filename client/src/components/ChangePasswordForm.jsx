import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import PasswordChecks, { passwordChecks } from './PasswordChecks.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ChangePasswordForm() {
  const { changePassword, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const headingRef = useRef(null);
  const checks = passwordChecks(password, confirmation);
  const valid = checks.every(({ passed }) => passed);
  const inputType = showPassword ? 'text' : 'password';

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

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
    <>
      <h1 id="login-heading" ref={headingRef} tabIndex={-1}>Đổi mật khẩu lần đầu</h1>
      <p className="login-intro">Tạo mật khẩu mới để tiếp tục sử dụng.</p>
      {error && <Alert variant="danger" role="alert">{error}</Alert>}
      <Form className="login-form login-change-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <Form.Group controlId="new-password">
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
        <div>
          <Form.Check id="show-new-password" label="Hiện mật khẩu"
            checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
          <PasswordChecks id="new-password-checks" checks={checks} />
        </div>
        <div className="login-change-actions">
          <Button type="button" variant="outline-secondary" onClick={logout} disabled={submitting}>
            Đăng xuất
          </Button>
          <Button className="login-submit" type="submit" disabled={!valid || submitting}>
            {submitting ? 'Đang lưu…' : 'Đổi mật khẩu'}
          </Button>
        </div>
      </Form>
    </>
  );
}
