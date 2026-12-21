export default class AuthUserRepository {
  async create() {
    throw new Error('AuthUserRepository.create must be implemented.');
  }

  async findByPhoneNumber() {
    throw new Error('AuthUserRepository.findByPhoneNumber must be implemented.');
  }

  async findById() {
    throw new Error('AuthUserRepository.findById must be implemented.');
  }

  async findPasswordCredentials() {
    throw new Error('AuthUserRepository.findPasswordCredentials must be implemented.');
  }

  async updatePassword() {
    throw new Error('AuthUserRepository.updatePassword must be implemented.');
  }
}
