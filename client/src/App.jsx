// Khai báo toàn bộ route của app. Mỗi route trỏ tới một trang (hiện là placeholder).
import { Navigate, Routes, Route, useMatch } from 'react-router-dom';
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

  return (
    <>
      {!isRootPage && !isLoginPage && <Navbar />}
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
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/accounts"
          element={
            <ProtectedRoute role="admin">
              <Accounts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/questions"
          element={
            <ProtectedRoute role="admin">
              <Questions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/categories"
          element={
            <ProtectedRoute role="admin">
              <Categories />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/license-types"
          element={
            <ProtectedRoute role="admin">
              <LicenseTypes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/exam-events"
          element={
            <ProtectedRoute role="admin">
              <ExamEvents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/scoreboard"
          element={
            <ProtectedRoute role="admin">
              <Scoreboard />
            </ProtectedRoute>
          }
        />

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
