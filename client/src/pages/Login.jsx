import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';

export default function Login() {
  const { user, loading, login } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (user) {
    const canReturn = state?.from && (!state.role || state.role === user.role);
    const destination = canReturn ? state.from : user.role === 'admin' ? '/admin' : '/join';
    return <Navigate to={destination} replace />;
  }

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
    <main className="login-page">
      <div className="login-card">
        <div className="login-hero">
          <p className="login-hero-brand">DriveReady</p>
          <p className="login-hero-tagline">Thi sát hạch lý thuyết lái xe</p>
        </div>

        <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-panel-content">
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
              <Button className="login-submit" type="submit" disabled={loading || submitting}>
                {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
                {!submitting && <span aria-hidden="true">→</span>}
              </Button>
            </Form>
          </div>
        </section>
      </div>
    </main>
  );
}
