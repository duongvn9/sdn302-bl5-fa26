// Thanh điều hướng của trang thí sinh.
import { Button, Navbar as BsNavbar, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { roleHome } from '../authNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { logout } = useAuth();

  return (
    <BsNavbar variant="dark" className="candidate-navbar">
      <Container fluid className="candidate-shell">
        <BsNavbar.Brand as={Link} to={roleHome.candidate}>
          DriveReady
        </BsNavbar.Brand>
        <Button type="button" variant="outline-light" className="candidate-logout" onClick={logout}>
          Đăng xuất
        </Button>
      </Container>
    </BsNavbar>
  );
}
