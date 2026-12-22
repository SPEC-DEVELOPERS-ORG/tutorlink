export default class TutorProfileError extends Error {
  constructor({ code, message, statusCode = 400, errors }) {
    super(message);
    this.name = 'TutorProfileError';
    this.code = code;
    this.statusCode = statusCode;
    if (errors) this.errors = errors;
  }
}
