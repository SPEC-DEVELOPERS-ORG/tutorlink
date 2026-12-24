import AuthError from '../../domain/AuthError.js';

const accountStatuses = new Set(['active', 'suspended', 'deactivated']);

function invalid(message) {
  return new AuthError({ code: 'INVALID_ACCOUNT_STATUS', message });
}

function notFound() {
  return new AuthError({
    code: 'USER_NOT_FOUND',
    message: 'The requested account was not found.',
  });
}

function forbidden() {
  return new AuthError({
    code: 'FORBIDDEN',
    message: 'This administrative account operation is not permitted.',
  });
}

function conflict() {
  return new AuthError({
    code: 'ACCOUNT_STATUS_CONFLICT',
    message: 'The account changed before this operation could be applied.',
  });
}

export default function createManageAdministrativeAccounts({
  userRepository,
  revokeUserSessions,
  clock = () => new Date(),
}) {
  async function getAccount(userId) {
    const account = await userRepository.findForAdministration(userId);
    if (!account) throw notFound();
    return account;
  }

  async function listAccounts(filters) {
    return userRepository.listForAdministration(filters);
  }

  async function countUsers() {
    return userRepository.countUsers();
  }

  async function changeStatus({
    actorUserId,
    userId,
    status,
    reason,
    suspendedUntil,
    expectedUpdatedAt,
    session,
  }) {
    if (!accountStatuses.has(status)) throw invalid('The requested account status is invalid.');
    if (!expectedUpdatedAt || Number.isNaN(new Date(expectedUpdatedAt).getTime())) {
      throw invalid('A valid expected account update time is required.');
    }
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      throw invalid('A reason of 1 to 1000 characters is required for this status change.');
    }
    if (suspendedUntil != null) {
      if (status !== 'suspended' || Number.isNaN(new Date(suspendedUntil).getTime())) {
        throw invalid('A suspension end time is only valid for a suspension.');
      }
      if (new Date(suspendedUntil) <= clock()) {
        throw invalid('The suspension end time must be in the future.');
      }
    }

    const current = await getAccount(userId);
    if (actorUserId === userId || current.role === 'administrator') throw forbidden();
    if (current.status === 'deactivated') throw conflict();
    if (current.status === status) throw conflict();

    const updated = await userRepository.changeAccountStatus(
      userId,
      {
        status,
        suspensionReason: status === 'suspended'
          ? reason.trim()
          : undefined,
        suspendedUntil: status === 'suspended' ? suspendedUntil : undefined,
        expectedUpdatedAt,
      },
      { session },
    );
    if (!updated) throw notFound();
    if (updated.conflict) throw conflict();

    if (status !== 'active') await revokeUserSessions(userId, { session });
    return updated;
  }

  return { listAccounts, countUsers, getAccount, changeStatus };
}
