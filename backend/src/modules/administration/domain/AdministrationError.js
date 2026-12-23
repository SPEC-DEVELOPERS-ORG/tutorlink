export default class AdministrationError extends Error {
  constructor({ code, message, statusCode = 400 }) {
    super(message);
    this.name = 'AdministrationError';
    this.code = code;
    this.statusCode = statusCode;
  }
}
