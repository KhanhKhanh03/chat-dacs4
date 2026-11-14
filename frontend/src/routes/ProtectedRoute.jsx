import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) return <div>Loading...</div>; // Đợi load xong user từ localStorage

  // Nếu chưa đăng nhập, đá về trang login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Nếu đã đăng nhập nhưng role không nằm trong danh sách cho phép
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />; // Bạn có thể tạo trang báo lỗi 403
  }

  return <Outlet />;
}