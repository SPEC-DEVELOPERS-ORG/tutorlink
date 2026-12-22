import React from 'react';

export default function FormField({ label, htmlFor, error, hint, children }) {
  return (
    <div className="form-field">
      {label ? <label htmlFor={htmlFor}>{label}</label> : null}
      {children}
      {error ? (
        <span id={htmlFor ? `${htmlFor}-error` : undefined} className="form-error">
          {error}
        </span>
      ) : null}
      {!error && hint ? (
        <span id={htmlFor ? `${htmlFor}-hint` : undefined} className="form-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}