export default class TutoringRequestError extends Error {
  constructor({ code, message, statusCode = 400, errors }) {
    super(message);
    this.name = 'TutoringRequestError';
    this.code = code;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
