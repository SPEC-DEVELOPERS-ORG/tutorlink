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
