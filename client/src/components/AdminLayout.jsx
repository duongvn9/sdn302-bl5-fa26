import { useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { roleHome } from '../authNavigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import AdminScrollArea from './AdminScrollArea.jsx';
import './AdminLayout.css';

const navigation = [
  { to: roleHome.admin, label: 'Tổng quan', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z' },
  { to: '/admin/exam-events', label: 'Quản lý ca thi', icon: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z' },
  { to: '/admin/questions', label: 'Ngân hàng câu hỏi', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3 M12 17h.01' },
  { to: '/admin/categories', label: 'Chủ đề câu hỏi', icon: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z M7 7h.01' },
  { to: '/admin/license-types', label: 'Hạng bằng', icon: 'M3 5h18v14H3z M7 10h5 M7 14h3 M16 11a2 2 0 1 0 0-.01' },
  { to: '/admin/accounts', label: 'Quản lý tài khoản', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-4 M17 3a4 4 0 0 1 0 8' },
  { to: '/admin/scoreboard', label: 'Kết quả & thống kê', icon: 'M3 3v18h18 M7 16v-4 M12 16V8 M17 16v-6' },
];

function Icon({ path }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const accountSection = useMatch('/admin/accounts/*');
  const [menuOpen, setMenuOpen] = useState(false);
  const name = user.fullName || user.username || 'Quản trị viên';
  const initials = name.trim().split(/\s+/).slice(-2).map((word) => word[0]).join('').toUpperCase();

  return (
    <div className="admin-layout">
      <header className="admin-mobile-bar">
        <button className="admin-menu-toggle" type="button" aria-controls="admin-sidebar"
          aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <Icon path="M4 6h16 M4 12h16 M4 18h16" />
          Menu
        </button>
        <span>DriveReady</span>
      </header>

      <Offcanvas responsive="lg" className="admin-sidebar" id="admin-sidebar" aria-labelledby="admin-brand-title"
        show={menuOpen} onHide={() => setMenuOpen(false)}>
        <div className="admin-sidebar-body">
          <div className="admin-brand">
            <span className="admin-brand-mark" aria-hidden="true" />
            <strong id="admin-brand-title">DriveReady</strong>
            <button className="admin-menu-close d-lg-none" type="button" aria-label="Đóng menu"
              onClick={() => setMenuOpen(false)}>
              <Icon path="m6 6 12 12 M18 6 6 18" />
            </button>
          </div>

          <AdminScrollArea as="nav" className="admin-nav" aria-label="Điều hướng quản trị">
            {navigation.map(({ to, label, icon }) => (
              <NavLink key={to} to={to} end={to === roleHome.admin} className="admin-nav-link"
                onClick={() => setMenuOpen(false)}>
                <Icon path={icon} />
                {label}
              </NavLink>
            ))}
          </AdminScrollArea>

          <div className="admin-sidebar-footer">
            <div className="admin-profile">
              <span className="admin-avatar" aria-hidden="true">{initials}</span>
              <div className="admin-profile-name">
                <strong title={name}>{name}</strong>
                <span>Quản trị viên</span>
              </div>
            </div>
            <button className="admin-nav-link admin-logout" type="button" onClick={logout}>
              <Icon path="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5 M9 12h12 m-4-4 4 4-4 4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </Offcanvas>

      <AdminScrollArea as="main" className="admin-main" key={accountSection?.pathnameBase ?? pathname} tabIndex={0}>
        <div className="admin-content">
          <Outlet />
        </div>
      </AdminScrollArea>
    </div>
  );
}
