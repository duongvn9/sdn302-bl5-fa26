// Bọc các trang cần đăng nhập (và tùy chọn: cần đúng vai trò).
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p className="text-center mt-4" role="status">Đang khôi phục phiên đăng nhập…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location, role }} />;
  }
  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }
  return children;
}
