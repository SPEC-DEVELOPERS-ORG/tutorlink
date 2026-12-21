export default class AuthError extends Error {
  constructor({ code, message, errors }) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.errors = errors;
  }
}
