export default class PasswordHasher {
  async hash() {
    throw new Error('PasswordHasher.hash must be implemented.');
  }

  async verify() {
    throw new Error('PasswordHasher.verify must be implemented.');
  }

  async verifyDummy() {
    throw new Error('PasswordHasher.verifyDummy must be implemented.');
  }
}
