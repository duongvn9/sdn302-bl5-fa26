import { useState } from 'react';
import { Alert, Button, Container, Form } from 'react-bootstrap';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { user, loading, register } = useAuth();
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
      await register(fields.get('fullName'), fields.get('email'), fields.get('password'));
    } catch (error) {
      setError(error.response?.data?.message || 'Không thể đăng ký. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Container className="py-5" style={{ maxWidth: 480 }}>
      <h1 className="mb-4">Đăng ký tài khoản thí sinh</h1>
      {error && <Alert variant="danger" role="alert">{error}</Alert>}
      <Form onSubmit={handleSubmit}>
        <Form.Group className="mb-3" controlId="register-name">
          <Form.Label>Họ và tên</Form.Label>
          <Form.Control name="fullName" autoComplete="name" required />
        </Form.Group>
        <Form.Group className="mb-3" controlId="register-email">
          <Form.Label>Email</Form.Label>
          <Form.Control name="email" type="email" autoComplete="username" required />
        </Form.Group>
        <Form.Group className="mb-3" controlId="register-password">
          <Form.Label>Mật khẩu</Form.Label>
          <Form.Control
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            aria-describedby="register-password-help"
            required
          />
          <Form.Text id="register-password-help">Ít nhất 8 ký tự.</Form.Text>
        </Form.Group>
        <Button type="submit" disabled={loading || submitting}>
          {submitting ? 'Đang đăng ký…' : 'Đăng ký'}
        </Button>
      </Form>
      <p className="mt-3">Đã có tài khoản? <Link to="/login" state={state}>Đăng nhập</Link></p>
    </Container>
  );
}
