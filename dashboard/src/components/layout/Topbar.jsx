import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Menu, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_ROUTES } from '../../config/constants';

export default function Topbar({ onMenu }) {
  const { administrator, logout, clearSession } = useAuth();
  const navigate = useNavigate();
  const [logoutError, setLogoutError] = React.useState('');

  async function handleLogout() {
    setLogoutError('');
    const result = await logout();
    if (!result.serverLogoutSucceeded) {
      setLogoutError(
        'Server session revocation was not confirmed. Retry logout or sign in again.',
      );
      return;
    }
    navigate(ADMIN_ROUTES.LOGIN, { replace: true });
  }

  function handleLocalLogout() {
    clearSession();
    navigate(ADMIN_ROUTES.LOGIN, {
      replace: true,
      state: { logoutUnconfirmed: true },
    });
  }

  return (
    <header className="topbar">
      {logoutError ? (
        <div className="topbar-logout-error" role="alert">
          {logoutError}
          <button type="button" onClick={handleLocalLogout}>
            Sign out locally
          </button>
        </div>
      ) : null}
      <button
        type="button"
        className="topbar-menu"
        aria-label="Open navigation"
        onClick={onMenu}
      >
        <Menu size={20} />
      </button>
      <div className="topbar-status">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>Administrator</span>
      </div>
      <div className="topbar-profile">
        <div className="topbar-avatar" aria-hidden="true">
          {(administrator?.fullName || 'Admin')
            .split(' ')
            .map((part) => part[0])
            .join('')
            .slice(0, 2)
            .toUpperCase()}
        </div>
        <div className="topbar-user">
          <strong>{administrator?.fullName || 'Administrator'}</strong>
          <Link to="/profile" className="topbar-profile-link">
            Profile & settings
          </Link>
        </div>
        <button
          type="button"
          className="topbar-chevron"
          aria-label="Log out"
          title="Log out"
          onClick={handleLogout}
        >
          <ChevronDown size={18} />
        </button>
      </div>
    </header>
  );
}
