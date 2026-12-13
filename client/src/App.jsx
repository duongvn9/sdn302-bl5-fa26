import { Navigate, Routes, Route } from 'react-router-dom';
import { changePasswordPath, roleHome } from './authNavigation.js';
import AdminLayout from './components/AdminLayout.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';

// Trang công khai / thí sinh
import Login from './pages/Login.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Home from './pages/Home.jsx';
import JoinExam from './pages/JoinExam.jsx';
import ExamRoom from './pages/ExamRoom.jsx';
import Result from './pages/Result.jsx';
import NotFound from './pages/NotFound.jsx';

// Trang quản trị (admin)
import Dashboard from './pages/admin/Dashboard.jsx';
import Accounts from './pages/admin/Accounts.jsx';
import AccountDetails from './pages/admin/AccountDetails.jsx';
import ExamEvents from './pages/admin/ExamEvents.jsx';
import Questions from './pages/admin/Questions.jsx';
import Categories from './pages/admin/Categories.jsx';
import LicenseTypes from './pages/admin/LicenseTypes.jsx';
import Scoreboard from './pages/admin/Scoreboard.jsx';

function RoleHomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={roleHome[user.role]} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ProtectedRoute><RoleHomeRedirect /></ProtectedRoute>} />
      <Route path="/login" element={<Login />} />
      <Route path={changePasswordPath} element={<ChangePassword />} />
      <Route
        path={roleHome.candidate}
        element={
          <ProtectedRoute role="candidate">
            <Navbar />
            <Home />
          </ProtectedRoute>
        }
      />
      <Route
        path="/join"
        element={
          <ProtectedRoute role="candidate">
            <Navbar />
            <JoinExam />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exam/:attemptId"
        element={
          <ProtectedRoute role="candidate">
            <Navbar />
            <ExamRoom />
          </ProtectedRoute>
        }
      />
      <Route
        path="/result/:attemptId"
        element={
          <ProtectedRoute role="candidate">
            <Navbar />
            <Result />
          </ProtectedRoute>
        }
      />
      <Route
        path={roleHome.admin}
        element={
          <ProtectedRoute role="admin">
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="exam-events" element={<ExamEvents />} />
        <Route path="questions" element={<Questions />} />
        <Route path="categories" element={<Categories />} />
        <Route path="license-types" element={<LicenseTypes />} />
        <Route path="accounts" element={<Accounts />}>
          <Route path=":accountId" element={<AccountDetails />} />
        </Route>
        <Route path="scoreboard" element={<Scoreboard />} />
        <Route path="scoreboard/:attemptId" element={<Result />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
