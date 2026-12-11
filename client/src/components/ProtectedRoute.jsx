// Bọc các trang cần đăng nhập (và tùy chọn: cần đúng vai trò).
import { Navigate } from 'react-router-dom';
import { changePasswordPath, roleHome } from '../authNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="text-center mt-4" role="status">Đang khôi phục phiên đăng nhập…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.mustChangePassword) {
    return <Navigate to={changePasswordPath} replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={roleHome[user.role]} replace />;
  }
  return children;
}
