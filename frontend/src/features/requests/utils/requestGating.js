export const EXACT_REQUEST_STATUSES = [
  'Pending',
  'Accepted',
  'Completion Pending',
  'Declined',
  'Withdrawn',
  'Cancelled',
  'Completed',
];

const CONTACT_VISIBLE_STATUSES = new Set(['Accepted', 'Completion Pending']);

/**
 * Contact details (other party phone number) and exact serviceAddress may ONLY
 * be displayed in RequestDetailScreen when status is Accepted or Completion Pending.
 */
export function canViewContactDetails(status) {
  return CONTACT_VISIBLE_STATUSES.has(status);
}

export function canEditServiceAddress(status, role) {
  return role === 'parent' && CONTACT_VISIBLE_STATUSES.has(status);
}

export function getAllowedRequestActions(request, user) {
  const actions = {
    accept: false,
    decline: false,
    withdraw: false,
    cancel: false,
    markComplete: false,
    confirmCompletion: false,
    rejectCompletion: false,
    leaveReview: false,
    report: Boolean(user?.id && request?.id),
  };

  if (!request || !user) return actions;
  const { status, completionPendingBy, hasReview } = request;
  const { role, id: userId } = user;

  if (status === 'Pending') {
    if (role === 'tutor') {
      actions.accept = true;
      actions.decline = true;
    } else if (role === 'parent') {
      actions.withdraw = true;
    }
  } else if (status === 'Accepted') {
    if (role === 'parent' || role === 'tutor') {
      actions.cancel = true;
      actions.markComplete = true;
    }
  } else if (status === 'Completion Pending') {
    if (role === 'parent' || role === 'tutor') {
      const isInitiator = Boolean(completionPendingBy && userId && completionPendingBy === userId);
      if (!isInitiator) {
        actions.confirmCompletion = true;
        actions.rejectCompletion = true;
      }
    }
  } else if (status === 'Completed') {
    if (role === 'parent' && !hasReview) {
      actions.leaveReview = true;
    }
  }

  return actions;
}
