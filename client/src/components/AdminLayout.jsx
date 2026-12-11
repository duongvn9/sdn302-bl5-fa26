import { useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import './AdminLayout.css';

const navigation = [
  { to: '/admin', label: 'Tổng quan', icon: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z' },
  { to: '/admin/accounts', label: 'Quản lý tài khoản', icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-4 M17 3a4 4 0 0 1 0 8' },
  { to: '/admin/questions', label: 'Ngân hàng câu hỏi', icon: 'M6 3h12a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8 8h8 M8 12h8 M8 16h5' },
  { to: '/admin/categories', label: 'Chủ đề', icon: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { to: '/admin/license-types', label: 'Hạng bằng lái', icon: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M6 14h4 M8 11h.01 M14 9h4 M14 14h4' },
  { to: '/admin/exam-events', label: 'Kỳ thi', icon: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7 3v4 M17 3v4 M3 10h18 M8 15h2 M14 15h2' },
  { to: '/admin/scoreboard', label: 'Kết quả & thống kê', icon: 'M4 4v16h16 M9 16v-4 M14 16V8 M19 16V5' },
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

          <nav className="admin-nav" aria-label="Điều hướng quản trị">
            {navigation.map(({ to, label, icon }) => (
              <NavLink key={to} to={to} end={to === '/admin'} className="admin-nav-link"
                onClick={() => setMenuOpen(false)}>
                <Icon path={icon} />
                {label}
              </NavLink>
            ))}
          </nav>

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
              Đăng xuất
            </button>
          </div>
        </div>
      </Offcanvas>

      <main className="admin-main" key={pathname} tabIndex={0}>
        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
