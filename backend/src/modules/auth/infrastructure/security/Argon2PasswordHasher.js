import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import PasswordHasher from '../../application/ports/PasswordHasher.js';

export default class Argon2PasswordHasher extends PasswordHasher {
  constructor({ memoryCost = 65_536, timeCost = 3, parallelism = 4 } = {}) {
    super();
    this.options = {
      type: argon2.argon2id,
      memoryCost,
      timeCost,
      parallelism,
      hashLength: 32,
    };
    this.dummyPasswordHashPromise = null;
  }

  async hash(password) {
    return argon2.hash(password, this.options);
  }

  async verify(passwordHash, password) {
    try {
      return await argon2.verify(passwordHash, password, {
        type: argon2.argon2id,
      });
    } catch {
      return false;
    }
  }

  async verifyDummy(password) {
    if (!this.dummyPasswordHashPromise) {
      const dummyPassword = randomBytes(32).toString('base64url');
      this.dummyPasswordHashPromise = this.hash(dummyPassword);
    }

    const dummyPasswordHash = await this.dummyPasswordHashPromise;
    await this.verify(dummyPasswordHash, password);
  }
}
