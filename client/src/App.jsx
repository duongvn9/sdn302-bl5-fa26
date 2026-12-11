import { Navigate, Routes, Route, useMatch } from 'react-router-dom';
import AdminLayout from './components/AdminLayout.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// Trang công khai / thí sinh
import Login from './pages/Login.jsx';
import JoinExam from './pages/JoinExam.jsx';
import ExamRoom from './pages/ExamRoom.jsx';
import Result from './pages/Result.jsx';
import NotFound from './pages/NotFound.jsx';

// Trang quản trị (admin)
import Dashboard from './pages/admin/Dashboard.jsx';
import Accounts from './pages/admin/Accounts.jsx';
import Questions from './pages/admin/Questions.jsx';
import Categories from './pages/admin/Categories.jsx';
import LicenseTypes from './pages/admin/LicenseTypes.jsx';
import ExamEvents from './pages/admin/ExamEvents.jsx';
import Scoreboard from './pages/admin/Scoreboard.jsx';

export default function App() {
  const isRootPage = useMatch('/');
  const isLoginPage = useMatch('/login');
  const isAdminPage = useMatch('/admin/*');

  return (
    <>
      {!isRootPage && !isLoginPage && !isAdminPage && <Navbar />}
      <Routes>
        {/* Công khai */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />

        {/* Thí sinh (cần đăng nhập) */}
        <Route
          path="/join"
          element={
            <ProtectedRoute>
              <JoinExam />
            </ProtectedRoute>
          }
        />
        <Route
          path="/exam/:attemptId"
          element={
            <ProtectedRoute>
              <ExamRoom />
            </ProtectedRoute>
          }
        />
        <Route
          path="/result/:attemptId"
          element={
            <ProtectedRoute>
              <Result />
            </ProtectedRoute>
          }
        />

        {/* Quản trị (cần role admin) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="accounts" element={<Accounts />} />
          <Route path="questions" element={<Questions />} />
          <Route path="categories" element={<Categories />} />
          <Route path="license-types" element={<LicenseTypes />} />
          <Route path="exam-events" element={<ExamEvents />} />
          <Route path="scoreboard" element={<Scoreboard />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
