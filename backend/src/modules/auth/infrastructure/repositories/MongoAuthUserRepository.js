import AuthUserRepository from '../../application/ports/AuthUserRepository.js';

function toAuthUserRecord(document, { includeCredentials = false } = {}) {
  if (!document) return null;

  const record = {
    id: document._id.toString(),
    fullName: document.fullName,
    role: document.role,
    status: document.status,
    mustChangePassword: Boolean(document.mustChangePassword),
    credentialVersion: document.credentialVersion ?? 0,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };

  if (includeCredentials) {
    record.phoneNumber = document.phoneNumber;
    record.passwordHash = document.passwordHash;
  }

  return record;
}

function toAdministrativeAccountRecord(document) {
  if (!document) return null;

  return {
    id: document._id.toString(),
    fullName: document.fullName,
    role: document.role,
    status: document.status,
    suspensionReason: document.suspensionReason,
    suspendedUntil: document.suspendedUntil,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

export default class MongoAuthUserRepository extends AuthUserRepository {
  constructor({ User }) {
    super();
    this.User = User;
  }

  async create(userData) {
    const document = await this.User.create(userData);
    return toAuthUserRecord(document);
  }

  async findByPhoneNumber(phoneNumber) {
    const document = await this.User.findOne({ phoneNumber }).select(
      '+phoneNumber +passwordHash',
    );
    return toAuthUserRecord(document, { includeCredentials: true });
  }

  async findById(userId) {
    const document = await this.User.findById(userId);
    return toAuthUserRecord(document);
  }

  async reactivateExpiredSuspension(userId, now) {
    const document = await this.User.findOneAndUpdate(
      { _id: userId, status: 'suspended', suspendedUntil: { $lte: now } },
      { $set: { status: 'active' }, $unset: { suspensionReason: 1, suspendedUntil: 1 } },
      { new: true, runValidators: true },
    );
    return toAuthUserRecord(document);
  }

  async listForAdministration({ role, status, query, skip, limit }) {
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (query) {
      const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.fullName = { $regex: escapedQuery, $options: 'i' };
    }

    const [documents, total] = await Promise.all([
      this.User.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.User.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map(toAdministrativeAccountRecord),
      total,
    };
  }

  async countUsers() {
    return this.User.countDocuments({}).exec();
  }

  async findForAdministration(userId) {
    const document = await this.User.findById(userId).lean().exec();
    return toAdministrativeAccountRecord(document);
  }

  async changeAccountStatus(
    userId,
    { status, suspensionReason, suspendedUntil, expectedUpdatedAt },
    { session } = {},
  ) {
    let query = this.User.findOne({ _id: userId, role: { $ne: 'administrator' } });
    if (session && typeof query.session === 'function') query = query.session(session);
    const document = await query;
    if (!document) return null;
    if (new Date(document.updatedAt).getTime() !== new Date(expectedUpdatedAt).getTime()) {
      return { conflict: true };
    }

    document.status = status;
    if (status === 'suspended') {
      document.suspensionReason = suspensionReason;
      document.suspendedUntil = suspendedUntil;
    } else {
      document.suspensionReason = undefined;
      document.suspendedUntil = undefined;
    }

    try {
      await document.save(session ? { session } : undefined);
    } catch (error) {
      if (error?.name === 'VersionError') return { conflict: true };
      throw error;
    }

    return toAdministrativeAccountRecord(document);
  }

  async findPasswordCredentials(userId) {
    const document = await this.User.findById(userId).select('+passwordHash');
    if (!document) return null;

    return {
      id: document._id.toString(),
      passwordHash: document.passwordHash,
      status: document.status,
      mustChangePassword: Boolean(document.mustChangePassword),
      credentialVersion: document.credentialVersion ?? 0,
    };
  }

  async updatePassword(
    userId,
    passwordHash,
    { session, expectedCredentialVersion } = {},
  ) {
    const versionFilter = expectedCredentialVersion === 0
      ? {
        $or: [
          { credentialVersion: 0 },
          { credentialVersion: { $exists: false } },
        ],
      }
      : { credentialVersion: expectedCredentialVersion };
    const query = expectedCredentialVersion == null
      ? this.User.findById(userId)
      : this.User.findOne({ _id: userId, ...versionFilter });
    let credentialQuery = query.select('+passwordHash');
    if (session && typeof credentialQuery.session === 'function') {
      credentialQuery = credentialQuery.session(session);
    }
    const document = await credentialQuery;
    if (!document) return null;

    document.passwordHash = passwordHash;
    document.mustChangePassword = false;
    document.credentialVersion = (document.credentialVersion ?? 0) + 1;
    if (session) {
      await document.save({ session });
    } else {
      await document.save();
    }
    return toAuthUserRecord(document);
  }
}
