export default class ParentProfileError extends Error {
  constructor({ code, message, statusCode, errors }) {
    super(message);
    this.name = 'ParentProfileError';
    this.code = code;
    this.statusCode = statusCode;
    if (errors) this.errors = errors;
  }
}
