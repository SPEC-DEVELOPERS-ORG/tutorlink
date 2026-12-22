import React from 'react';

export default function Input({ id, error, hint = false, className = '', ...props }) {
  return (
    <input
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={
        error && id
          ? `${id}-error`
          : hint && id
            ? `${id}-hint`
            : undefined
      }
      className={`form-input ${error ? 'form-input-error' : ''} ${className}`.trim()}
      {...props}
    />
  );
}