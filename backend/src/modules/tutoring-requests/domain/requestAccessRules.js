const CONTACT_ACCESS_STATUSES = new Set(['Accepted', 'Completion Pending']);

export function canReadRequestContactDetails(requestStatus) {
  return CONTACT_ACCESS_STATUSES.has(requestStatus);
}

export function canReadAccountPhoneNumber(accountStatus) {
  return accountStatus !== 'deactivated';
}
