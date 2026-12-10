import { Container, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';

export default function Home() {
  return (
    <Container className="py-5 text-center">
      <h1>DriveReady</h1>
      <p className="text-muted">Phần mềm thi sát hạch lý thuyết GPLX</p>
      {/* TODO: nội dung trang chủ. Nút dưới để thí sinh vào thi bằng mã. */}
      <Button as={Link} to="/join" variant="primary" className="mt-3">
        Vào thi bằng mã
      </Button>
    </Container>
  );
}
