import { useState } from 'react';
import { Alert, Button, Container, Form } from 'react-bootstrap';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, loading, login } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      await login(fields.get('email'), fields.get('password'));
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể đăng nhập. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Container className="py-5" style={{ maxWidth: 480 }}>
      <h1 className="mb-4">Đăng nhập</h1>
      {error && <Alert variant="danger" role="alert">{error}</Alert>}
      <Form onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="login-email">
          <Form.Label>Email</Form.Label>
          <Form.Control name="email" type="email" autoComplete="username" required />
        </Form.Group>
        <Form.Group className="mb-3" controlId="login-password">
          <Form.Label>Mật khẩu</Form.Label>
          <Form.Control name="password" type="password" autoComplete="current-password" required />
        </Form.Group>
        <Button type="submit" disabled={loading || submitting}>
          {submitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </Form>
      <p className="mt-3">Chưa có tài khoản? <Link to="/register" state={state}>Đăng ký</Link></p>
    </Container>
  );
}
