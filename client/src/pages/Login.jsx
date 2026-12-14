import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Navigate } from 'react-router-dom';
import { roleHome } from '../authNavigation.js';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';

function LoginForm() {
  const { login } = useAuth();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    setSubmitting(true);
    try {
      await login(fields.get('account'), fields.get('password'));
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể đăng nhập. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 id="login-heading">Đăng nhập</h1>
      <p className="login-intro">Sử dụng tài khoản được cung cấp để tiếp tục.</p>

      {error && <Alert className="login-error" variant="danger" role="alert">{error}</Alert>}
      <Form className="login-form" onSubmit={handleSubmit} aria-busy={submitting}>
        <Form.Group controlId="login-account">
          <Form.Label>Tài khoản</Form.Label>
          <Form.Control
            name="account"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Nhập tài khoản"
            required
          />
        </Form.Group>
        <Form.Group controlId="login-password">
          <Form.Label>Mật khẩu</Form.Label>
          <div className="login-password-field">
            <Form.Control
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              required
            />
            <button
              className="login-password-toggle"
              type="button"
              aria-controls="login-password"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              onClick={() => setShowPassword(!showPassword)}
            >
              <span className="login-eye" aria-hidden="true">
                {showPassword && <span className="login-eye-slash" />}
              </span>
            </button>
          </div>
        </Form.Group>
        <Button className="login-submit" type="submit" disabled={submitting}>
          {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
          {!submitting && <span aria-hidden="true">→</span>}
        </Button>
      </Form>
    </>
  );
}

export default function Login() {
  const { user, loading } = useAuth();

  if (user && !user.mustChangePassword) {
    return <Navigate to={roleHome[user.role]} replace />;
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-hero">
          <p className="login-hero-brand">DriveReady</p>
          <p className="login-hero-tagline">Thi sát hạch lý thuyết lái xe</p>
        </div>

        <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-panel-content">
            {loading ? (
              <>
                <h1 id="login-heading">Đăng nhập</h1>
                <p className="login-intro" role="status">Đang khôi phục phiên đăng nhập…</p>
              </>
            ) : user ? <ChangePasswordForm /> : <LoginForm />}
          </div>
        </section>
      </div>
    </main>
  );
}
