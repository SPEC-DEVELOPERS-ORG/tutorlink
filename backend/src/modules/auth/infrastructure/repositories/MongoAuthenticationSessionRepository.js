import AuthenticationSessionRepository from '../../application/ports/AuthenticationSessionRepository.js';

function toSessionRecord(document) {
  if (!document) return null;

  return {
    id: document._id.toString(),
    userId: document.userId.toString(),
    clientType: document.clientType,
    credentialVersion: document.credentialVersion ?? 0,
    expiresAt: document.expiresAt,
    revokedAt: document.revokedAt,
  };
}

export default class MongoAuthenticationSessionRepository extends AuthenticationSessionRepository {
  constructor({ AuthenticationSession }) {
    super();
    this.AuthenticationSession = AuthenticationSession;
  }

  async create(sessionData) {
    const document = await this.AuthenticationSession.create(sessionData);
    return toSessionRecord(document);
  }

  async findActiveByTokenHash(refreshTokenHash, now = new Date()) {
    const document = await this.AuthenticationSession.findOne({
      refreshTokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    });
    return toSessionRecord(document);
  }

  async findActiveById(sessionId, now = new Date()) {
    const document = await this.AuthenticationSession.findOne({
      _id: sessionId,
      revokedAt: null,
      expiresAt: { $gt: now },
    });
    return toSessionRecord(document);
  }

  async revokeByTokenHash(refreshTokenHash, revokedAt = new Date()) {
    const result = await this.AuthenticationSession.updateOne(
      { refreshTokenHash, revokedAt: null },
      { $set: { revokedAt } },
    );
    return result.modifiedCount;
  }

  async updateCredentialVersion(
    sessionId,
    userId,
    credentialVersion,
    { session } = {},
  ) {
    const result = await this.AuthenticationSession.updateOne(
      {
        _id: sessionId,
        userId,
        revokedAt: null,
        credentialVersion: { $not: { $gte: credentialVersion } },
      },
      { $set: { credentialVersion } },
      { runValidators: true, ...(session ? { session } : {}) },
    );
    return result.modifiedCount;
  }

  async revokeAllForUser(userId, revokedAt = new Date(), { session } = {}) {
    const result = await this.AuthenticationSession.updateMany(
      { userId, revokedAt: null },
      { $set: { revokedAt } },
      session ? { session } : undefined,
    );
    return result.modifiedCount;
  }

  async revokeOthersForUser(
    userId,
    currentSessionId,
    revokedAt = new Date(),
    { session } = {},
  ) {
    const result = await this.AuthenticationSession.updateMany(
      { userId, _id: { $ne: currentSessionId }, revokedAt: null },
      { $set: { revokedAt } },
      session ? { session } : undefined,
    );
    return result.modifiedCount;
  }
}
