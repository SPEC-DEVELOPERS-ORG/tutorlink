import React from 'react';

export default function EmptyState({
  title = 'Nothing to show',
  message = 'There is no data available.',
}) {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}