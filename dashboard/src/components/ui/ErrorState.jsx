import React from 'react';
import Button from './Button';

export default function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="state-card state-error" role="alert">
      <strong>{title}</strong>
      {message ? <p>{message}</p> : null}
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}