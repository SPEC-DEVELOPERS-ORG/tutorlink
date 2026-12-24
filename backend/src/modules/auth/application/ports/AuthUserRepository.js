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

  async reactivateExpiredSuspension() {
    throw new Error('AuthUserRepository.reactivateExpiredSuspension must be implemented.');
  }

  async listForAdministration() {
    throw new Error('AuthUserRepository.listForAdministration must be implemented.');
  }

  async countUsers() {
    throw new Error('AuthUserRepository.countUsers must be implemented.');
  }

  async findForAdministration() {
    throw new Error('AuthUserRepository.findForAdministration must be implemented.');
  }

  async changeAccountStatus() {
    throw new Error('AuthUserRepository.changeAccountStatus must be implemented.');
  }

  async findPasswordCredentials() {
    throw new Error('AuthUserRepository.findPasswordCredentials must be implemented.');
  }

  async updatePassword() {
    throw new Error('AuthUserRepository.updatePassword must be implemented.');
  }
}
