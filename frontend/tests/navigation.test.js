import {
  EXACT_REQUEST_STATUSES,
  canEditServiceAddress,
  canViewContactDetails,
  getAllowedRequestActions,
} from '../src/features/requests/utils/requestGating';

describe('request status and role gating', () => {
  it('defines the exact 7 TutorLink statuses', () => {
    expect(EXACT_REQUEST_STATUSES).toEqual([
      'Pending',
      'Accepted',
      'Completion Pending',
      'Declined',
      'Withdrawn',
      'Cancelled',
      'Completed',
    ]);
  });

  it('allows contact and serviceAddress viewing ONLY for Accepted and Completion Pending', () => {
    expect(canViewContactDetails('Accepted')).toBe(true);
    expect(canViewContactDetails('Completion Pending')).toBe(true);

    ['Pending', 'Declined', 'Withdrawn', 'Cancelled', 'Completed'].forEach((status) => {
      expect(canViewContactDetails(status)).toBe(false);
    });
  });

  it('allows only parents to edit serviceAddress during Accepted or Completion Pending', () => {
    expect(canEditServiceAddress('Accepted', 'parent')).toBe(true);
    expect(canEditServiceAddress('Completion Pending', 'parent')).toBe(true);
    expect(canEditServiceAddress('Pending', 'parent')).toBe(false);
    expect(canEditServiceAddress('Accepted', 'tutor')).toBe(false);
    expect(canEditServiceAddress('Completed', 'parent')).toBe(false);
  });

  it('gates Pending actions by role', () => {
    const req = { id: 'r1', status: 'Pending' };
    expect(getAllowedRequestActions(req, { id: 'p1', role: 'parent' })).toMatchObject({
      withdraw: true,
      accept: false,
      decline: false,
    });
    expect(getAllowedRequestActions(req, { id: 't1', role: 'tutor' })).toMatchObject({
      accept: true,
      decline: true,
      withdraw: false,
    });
  });

  it('gates Completion Pending confirm/reject only to the other party', () => {
    const req = { id: 'r1', status: 'Completion Pending', completionPendingBy: 'p1' };
    expect(getAllowedRequestActions(req, { id: 'p1', role: 'parent' })).toMatchObject({
      confirmCompletion: false,
      rejectCompletion: false,
    });
    expect(getAllowedRequestActions(req, { id: 't1', role: 'tutor' })).toMatchObject({
      confirmCompletion: true,
      rejectCompletion: true,
    });
  });

  it('allows review only for parent on Completed arrangement without existing review', () => {
    expect(
      getAllowedRequestActions({ id: 'r1', status: 'Completed', hasReview: false }, { id: 'p1', role: 'parent' }).leaveReview,
    ).toBe(true);
    expect(
      getAllowedRequestActions({ id: 'r1', status: 'Completed', hasReview: true }, { id: 'p1', role: 'parent' }).leaveReview,
    ).toBe(false);
    expect(
      getAllowedRequestActions({ id: 'r1', status: 'Completed', hasReview: false }, { id: 't1', role: 'tutor' }).leaveReview,
    ).toBe(false);
    expect(
      getAllowedRequestActions({ id: 'r1', status: 'Accepted', hasReview: false }, { id: 'p1', role: 'parent' }).leaveReview,
    ).toBe(false);
  });
});
