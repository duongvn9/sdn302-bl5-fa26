// Bọc các trang cần đăng nhập (và tùy chọn: cần đúng vai trò).
// Khung — chưa chặn thật, mới chỉ dựng cấu trúc.
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, role }) {
  const { user } = useAuth();

  // TODO: khi chưa đăng nhập -> chuyển về /login.
  // TODO: khi yêu cầu role mà user.role không khớp -> chặn (vd về trang chủ).
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to="/" replace />;
  }
  return children;
}
