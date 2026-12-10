// Khối placeholder dùng chung cho các trang chưa làm nội dung.
import { Container, Alert } from 'react-bootstrap';

export default function Placeholder({ title, todo }) {
  return (
    <Container className="py-4">
      <h3>{title}</h3>
      <Alert variant="secondary" className="mt-3">
        TODO: {todo}
      </Alert>
    </Container>
  );
}
