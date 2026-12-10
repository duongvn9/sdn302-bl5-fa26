import { Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <Container className="py-5 text-center">
      <h2>404</h2>
      <p>Không tìm thấy trang.</p>
      <Link to="/">Về trang chủ</Link>
    </Container>
  );
}
