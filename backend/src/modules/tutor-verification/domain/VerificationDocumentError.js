export default class VerificationDocumentError extends Error {
  constructor({ code, message, statusCode = 400, errors }) {
    super(message);
    this.name = 'VerificationDocumentError';
    this.code = code;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}