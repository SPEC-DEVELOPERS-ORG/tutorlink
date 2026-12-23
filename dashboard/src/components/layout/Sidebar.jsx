import React from 'react';
import {
  BarChart3,
  FileCheck2,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../config/constants';
import { en } from '../../i18n/en';

const items = [
  { to: ADMIN_ROUTES.OVERVIEW, label: en.nav.overview, icon: LayoutDashboard, end: true },
  { to: ADMIN_ROUTES.USERS, label: en.nav.users, icon: Users },
  { to: ADMIN_ROUTES.TUTOR_PROFILES, label: en.nav.tutorProfiles, icon: ShieldCheck },
  { to: ADMIN_ROUTES.DOCUMENTS, label: en.nav.documents, icon: FileCheck2 },
  { to: ADMIN_ROUTES.REPORTS, label: en.nav.reports, icon: MessageSquareWarning },
  { to: ADMIN_ROUTES.REVIEWS, label: en.nav.reviews, icon: Star },
  { to: ADMIN_ROUTES.ACCOUNTS, label: en.nav.accounts, icon: Users },
  { to: ADMIN_ROUTES.STATISTICS, label: en.nav.statistics, icon: BarChart3 },
];

export default function Sidebar({ open, onNavigate }) {
  return (
    <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark">TL</span>
        <div>
          <strong>TutorLink</strong>
          <small>Administration</small>
        </div>
      </div>
      <nav className="sidebar-nav" aria-label="Administrator navigation">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`
            }
            onClick={onNavigate}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}