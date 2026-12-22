export default class AuthenticationSessionRepository {
  async create() {
    throw new Error('AuthenticationSessionRepository.create must be implemented.');
  }

  async findActiveByTokenHash() {
    throw new Error('AuthenticationSessionRepository.findActiveByTokenHash must be implemented.');
  }

  async findActiveById() {
    throw new Error('AuthenticationSessionRepository.findActiveById must be implemented.');
  }

  async revokeByTokenHash() {
    throw new Error('AuthenticationSessionRepository.revokeByTokenHash must be implemented.');
  }

  async updateCredentialVersion() {
    throw new Error('AuthenticationSessionRepository.updateCredentialVersion must be implemented.');
  }

  async revokeAllForUser() {
    throw new Error('AuthenticationSessionRepository.revokeAllForUser must be implemented.');
  }

  async revokeOthersForUser() {
    throw new Error('AuthenticationSessionRepository.revokeOthersForUser must be implemented.');
  }
}
