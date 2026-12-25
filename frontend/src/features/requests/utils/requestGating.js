export const REQUEST_STATUS = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  COMPLETION_PENDING: 'Completion Pending',
  DECLINED: 'Declined',
  WITHDRAWN: 'Withdrawn',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

const CONTACT_VISIBLE_STATUSES = new Set([
  REQUEST_STATUS.ACCEPTED,
  REQUEST_STATUS.COMPLETION_PENDING,
]);

/**
 * Determines which B5 lifecycle actions are permitted for the given caller role and status.
 * Backend remains authoritative and enforces all authorization and transitions.
 */
export function getPermittedRequestActions(status, role) {
  const normalizedRole = String(role || '').toLowerCase();
  const isParent = normalizedRole === 'parent';
  const isTutor = normalizedRole === 'tutor';

  return {
    canAccept: isTutor && status === REQUEST_STATUS.PENDING,
    canDecline: isTutor && status === REQUEST_STATUS.PENDING,
    canWithdraw: isParent && status === REQUEST_STATUS.PENDING,
    canCancel: (isParent || isTutor) && status === REQUEST_STATUS.ACCEPTED,
  };
}

/**
 * Privacy rule: contact details and optional service address may only be displayed
 * when the arrangement is Accepted or Completion Pending (and only if returned by backend).
 */
export function canViewPrivateContact(status, role) {
  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole !== 'parent' && normalizedRole !== 'tutor') {
    return false;
  }
  return CONTACT_VISIBLE_STATUSES.has(status);
}

export function extractOtherPartyPhone(request, role) {
  if (!canViewPrivateContact(request?.status, role)) return null;
  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'parent') {
    return request?.tutorPhoneNumber || request?.contact?.tutorPhoneNumber || request?.otherPartyPhone || null;
  }
  if (normalizedRole === 'tutor') {
    return request?.parentPhoneNumber || request?.contact?.parentPhoneNumber || request?.otherPartyPhone || null;
  }
  return null;
}

export function extractServiceAddress(request, role) {
  if (!canViewPrivateContact(request?.status, role)) return null;
  return request?.serviceAddress || null;
}
