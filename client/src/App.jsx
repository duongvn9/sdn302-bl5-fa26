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
import NotFound from './pages/NotFound.jsx';

// Trang quản trị (admin)
import Dashboard from './pages/admin/Dashboard.jsx';
import Accounts from './pages/admin/Accounts.jsx';
import AccountDetails from './pages/admin/AccountDetails.jsx';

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
        path={roleHome.admin}
        element={
          <ProtectedRoute role="admin">
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="accounts" element={<Accounts />}>
          <Route path=":accountId" element={<AccountDetails />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
