import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import PageHeader from '../../components/ui/PageHeader';
import { ADMIN_ROUTES } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { changeAdministratorPassword } from '../../services/api/adminApi';

export default function ChangePasswordPage() {
  const { refreshAdministrator } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const nextErrors = {};
    if (!currentPassword) nextErrors.currentPassword = 'Current password is required.';
    if (!newPassword) nextErrors.newPassword = 'New password is required.';
    if (newPassword && newPassword.length > 128) {
      nextErrors.newPassword = 'Password must contain no more than 128 characters.';
    }
    if (newPassword && newPassword === currentPassword) {
      nextErrors.newPassword = 'New password must be different from the current password.';
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');
    setSuccess('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await changeAdministratorPassword(currentPassword, newPassword);
      await refreshAdministrator();
      setSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      window.setTimeout(() => navigate(ADMIN_ROUTES.OVERVIEW, { replace: true }), 600);
    } catch (error) {
      setApiError(error.message || 'Unable to change password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="account-page">
      <PageHeader
        title="Change password"
        subtitle="Update your administrator credentials"
      />
      <section className="account-card">
        {apiError ? <div className="login-alert" role="alert">{apiError}</div> : null}
        {success ? <div className="account-success" role="status">{success}</div> : null}
        <form className="account-form" onSubmit={handleSubmit} noValidate>
          <FormField
            label="Current password"
            htmlFor="current-password"
            error={errors.currentPassword}
          >
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              error={errors.currentPassword}
            />
          </FormField>
          <FormField
            label="New password"
            htmlFor="new-password"
            error={errors.newPassword}
          >
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              error={errors.newPassword}
            />
          </FormField>
          <FormField
            label="Confirm new password"
            htmlFor="confirm-password"
            error={errors.confirmPassword}
          >
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              error={errors.confirmPassword}
            />
          </FormField>
          <Button type="submit" loading={submitting}>
            Change password
          </Button>
        </form>
      </section>
    </div>
  );
}