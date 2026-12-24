export default class ReviewError extends Error {
  constructor({ code, message, statusCode = 400 }) {
    super(message);
    this.name = 'ReviewError';
    this.code = code;
    this.statusCode = statusCode;
  }
}
