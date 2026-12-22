export default class AccessTokenService {
  async issue() {
    throw new Error('AccessTokenService.issue must be implemented.');
  }

  async verify() {
    throw new Error('AccessTokenService.verify must be implemented.');
  }
}
