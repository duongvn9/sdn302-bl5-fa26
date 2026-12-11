// Thanh điều hướng trên cùng, hiển thị liên kết theo vai trò.
import { Navbar as BsNavbar, Nav, Container } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, loading, logout } = useAuth();

  return (
    <BsNavbar bg="dark" variant="dark" expand="lg">
      <Container>
        <BsNavbar.Brand as={Link} to="/">
          DriveReady
        </BsNavbar.Brand>
        <BsNavbar.Toggle aria-controls="main-navigation" />
        <BsNavbar.Collapse id="main-navigation">
          <Nav className="me-auto">
            {user?.role === 'candidate' && <Nav.Link as={Link} to="/join">Vào thi</Nav.Link>}
            {user?.role === 'admin' && (
              <>
                <Nav.Link as={Link} to="/admin">Quản trị</Nav.Link>
                <Nav.Link as={Link} to="/admin/accounts">Quản lý tài khoản</Nav.Link>
              </>
            )}
          </Nav>
          {!loading && (
            <Nav>
              {user ? (
                <Nav.Link as="button" type="button" onClick={logout}>Đăng xuất</Nav.Link>
              ) : (
                <Nav.Link as={Link} to="/login">Đăng nhập</Nav.Link>
              )}
            </Nav>
          )}
        </BsNavbar.Collapse>
      </Container>
    </BsNavbar>
  );
}
