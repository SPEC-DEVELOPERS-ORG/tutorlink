import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import FormField from '../../components/ui/FormField';
import Input from '../../components/ui/Input';
import { useAuth } from '../../context/AuthContext';
import { en } from '../../i18n/en';
import { ADMIN_ROUTES } from '../../config/constants';

export default function AdminLoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const nextErrors = {};
    if (!phoneNumber.trim()) nextErrors.phoneNumber = 'Phone number is required.';
    if (!password) nextErrors.password = 'Password is required.';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const administrator = await login(phoneNumber.trim(), password);
      if (administrator.mustChangePassword) {
        navigate(ADMIN_ROUTES.CHANGE_PASSWORD, { replace: true });
      } else {
        navigate(location.state?.from?.pathname || ADMIN_ROUTES.OVERVIEW, { replace: true });
      }
    } catch (error) {
      setApiError(error.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="admin-login-title">
        <div className="login-brand" aria-hidden="true">
          <ShieldCheck size={30} />
        </div>
        <h1 id="admin-login-title">{en.appTitle}</h1>
        <p className="login-subtitle">{en.appSubtitle}</p>

        {apiError ? (
          <div className="login-alert" role="alert">
            {apiError}
          </div>
        ) : null}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <FormField
            label="Phone number"
            htmlFor="phone-number"
            error={errors.phoneNumber}
            hint
            hint="Use the phone number registered for the administrator account."
          >
            <Input
              id="phone-number"
              name="phoneNumber"
              type="tel"
              autoComplete="username"
              value={phoneNumber}
              onChange={(event) => setPhoneNumber(event.target.value)}
              error={errors.phoneNumber}
              placeholder="+2519XXXXXXXX"
            />
          </FormField>

          <FormField label="Password" htmlFor="password" error={errors.password}>
            <div className="password-control">
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={errors.password}
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </FormField>

          <Button type="submit" loading={submitting}>
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}