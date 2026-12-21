import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_ROUTES } from '../../config/constants';

export default function AdminProfilePage() {
  const { administrator } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="account-page">
      <PageHeader
        title="Profile & account"
        subtitle="Your signed-in administrator account"
        actions={
          <Button variant="secondary" onClick={() => navigate(ADMIN_ROUTES.CHANGE_PASSWORD)}>
            Change password
          </Button>
        }
      />
      <section className="account-card" aria-label="Administrator profile">
        <div className="profile-grid">
          <div className="profile-field">
            <span>Full name</span>
            <strong>{administrator?.fullName || 'Not available'}</strong>
          </div>
          <div className="profile-field">
            <span>Phone number</span>
            <strong>{administrator?.phoneNumber || 'Not available'}</strong>
          </div>
          <div className="profile-field">
            <span>Role</span>
            <strong>Administrator</strong>
          </div>
          <div className="profile-field">
            <span>Account status</span>
            <strong>{administrator?.status || 'Active'}</strong>
          </div>
        </div>
      </section>
    </div>
  );
}
