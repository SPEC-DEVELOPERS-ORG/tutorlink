import React from 'react';

export default function Button({
  children,
  variant = 'primary',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`btn btn-${variant} ${className}`.trim()}
      {...props}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}