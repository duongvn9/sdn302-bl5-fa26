// Thanh điều hướng của trang thí sinh.
import { Button, Navbar as BsNavbar, Container, Nav } from 'react-bootstrap';
import { Link, NavLink } from 'react-router-dom';
import { roleHome } from '../authNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { logout } = useAuth();

  return (
    <BsNavbar variant="dark" className="candidate-navbar">
      <Container fluid className="candidate-shell d-flex align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3">
          <BsNavbar.Brand as={Link} to={roleHome.candidate}>
            DriveReady
          </BsNavbar.Brand>
          <Nav className="d-flex flex-row gap-2">
            <Nav.Link as={NavLink} to={roleHome.candidate} end className="candidate-nav-item">
              Ca thi của tôi
            </Nav.Link>
            <Nav.Link as={NavLink} to="/join" className="candidate-nav-item">
              Nhập mã vào thi
            </Nav.Link>
          </Nav>
        </div>
        <Button type="button" variant="outline-light" className="candidate-logout" onClick={logout}>
          Đăng xuất
        </Button>
      </Container>
    </BsNavbar>
  );
}
