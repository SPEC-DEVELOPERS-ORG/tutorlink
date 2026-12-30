import { randomUUID } from 'node:crypto';
import AdministrationError from '../domain/AdministrationError.js';

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

function notFound() {
  return new AdministrationError({ code: 'RESOURCE_NOT_FOUND', message: 'User not found.', statusCode: 404 });
}

function forbidden() {
  return new AdministrationError({ code: 'FORBIDDEN', message: 'This account operation is not permitted.', statusCode: 403 });
}

function requireTransactionRunner(withTransaction) {
  if (typeof withTransaction !== 'function') {
    throw new TypeError('A transaction runner is required for administrative account actions.');
  }
}

export default function createAdminAccountManagementService({
  accounts,
  AccountWarning,
  AuditLog,
  notifications,
  withTransaction,
}) {
  async function listUsers(filters) {
    const { items, total } = await accounts.listAccounts({
      role: filters.role,
      status: filters.status,
      query: filters.query,
      skip: (filters.page - 1) * filters.limit,
      limit: filters.limit,
    });
    return { items, total, page: filters.page, limit: filters.limit };
  }

  async function getUser(userId) {
    return accounts.getAccount(userId);
  }

  async function getWarnings(userId) {
    const user = await accounts.getAccount(userId);
    if (!user) throw notFound();
    const warnings = await AccountWarning.find({ targetUserId: userId })
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .lean()
      .exec();
    return warnings.map((warning) => {
      const { _id, ...fields } = warning;
      return { ...fields, id: _id?.toString?.() ?? warning.id };
    });
  }

  async function issueWarning({ actorUserId, userId, reason }) {
    requireTransactionRunner(withTransaction);
    const target = await accounts.getAccount(userId);
    if (!target) throw notFound();
    if (actorUserId === userId || target.role === 'administrator') throw forbidden();
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      throw invalid('A warning reason of 1 to 1000 characters is required.');
    }

    const correlationId = randomUUID();
    const result = await withTransaction(async (session) => {
      const [warning] = await AccountWarning.create([{
        actorUserId,
        targetUserId: userId,
        reason: reason.trim(),
        correlationId,
      }], { session });
      await AuditLog.create([{
        actorUserId,
        action: 'ACCOUNT_WARNING_ISSUED',
        targetType: 'User',
        targetId: userId,
        outcome: 'Allowed',
        correlationId,
      }], { session });
      return warning.toObject();
    });
    await notifications?.createBestEffort?.({
      userId,
      eventType: 'WarningIssued',
      message: 'An administrator issued a warning to your account.',
      relatedResourceType: 'user',
      relatedResourceId: userId,
      deduplicationKey: `warning:${result._id ?? result.id}:issued`,
    });
    return result;
  }

  async function changeUserStatus({ actorUserId, userId, status, reason, suspendedUntil, expectedUpdatedAt }) {
    requireTransactionRunner(withTransaction);
    const target = await accounts.getAccount(userId);
    if (!target) throw notFound();
    if (actorUserId === userId || target.role === 'administrator') throw forbidden();

    const correlationId = randomUUID();
    const updated = await withTransaction(async (session) => {
      const updated = await accounts.changeStatus({
        actorUserId,
        userId,
        status,
        reason,
        suspendedUntil,
        expectedUpdatedAt,
        session,
      });
      await AuditLog.create([{
        actorUserId,
        action: `ACCOUNT_STATUS_CHANGED:${status}`,
        reason: typeof reason === 'string' ? reason.trim() : undefined,
        targetType: 'User',
        targetId: userId,
        outcome: 'Allowed',
        correlationId,
      }], { session });
      return updated;
    });
    if (status === 'suspended') {
      await notifications?.createBestEffort?.({
        userId,
        eventType: 'AccountSuspended',
        message: 'An administrator suspended your account.',
        relatedResourceType: 'user',
        relatedResourceId: userId,
        deduplicationKey: `account-status:${correlationId}:suspended`,
      });
    }
    return updated;
  }

  return { listUsers, getUser, getWarnings, issueWarning, changeUserStatus };
}
