// Thanh điều hướng trên cùng. Hiển thị link theo vai trò (khung).
import { Navbar as BsNavbar, Nav, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <BsNavbar bg="dark" variant="dark" expand="lg">
      <Container>
        <BsNavbar.Brand as={Link} to="/">
          DriveReady
        </BsNavbar.Brand>
        <Nav className="me-auto">
          <Nav.Link as={Link} to="/join">
            Vào thi
          </Nav.Link>
          {/* TODO: chỉ hiện menu Admin khi user.role === 'admin' */}
          {user?.role === 'admin' && (
            <Nav.Link as={Link} to="/admin">
              Quản trị
            </Nav.Link>
          )}
        </Nav>
        <Nav>
          {user ? (
            <Nav.Link onClick={logout}>Đăng xuất</Nav.Link>
          ) : (
            <Nav.Link as={Link} to="/login">
              Đăng nhập
            </Nav.Link>
          )}
        </Nav>
      </Container>
    </BsNavbar>
  );
}
