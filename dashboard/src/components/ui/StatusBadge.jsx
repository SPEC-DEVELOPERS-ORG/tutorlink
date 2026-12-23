import React from 'react';

const statusTone = {
  active: 'success',
  approved: 'success',
  verified: 'success',
  resolved: 'success',
  pending: 'warning',
  submitted: 'warning',
  'under review': 'warning',
  suspended: 'error',
  deactivated: 'error',
  rejected: 'error',
  dismissed: 'muted',
};

export default function StatusBadge({ status }) {
  const value = status || 'unknown';
  const tone = statusTone[String(value).toLowerCase()] || 'muted';
  return <span className={`admin-status admin-status-${tone}`}>{String(value).replaceAll('_', ' ')}</span>;
}
