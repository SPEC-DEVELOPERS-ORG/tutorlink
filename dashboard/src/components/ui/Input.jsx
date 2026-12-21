import React from 'react';

export default function Input({ id, error, className = '', ...props }) {
  return (
    <input
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={error && id ? `${id}-error` : undefined}
      className={`form-input ${error ? 'form-input-error' : ''} ${className}`.trim()}
      {...props}
    />
  );
}