import AdministrationError from '../domain/AdministrationError.js';
import {
  assignReportHandlingLevel,
  reportReasonCategories,
} from '../domain/reportPolicy.js';

const targetTypes = new Set(['user', 'review']);
const reasonCategories = new Set(reportReasonCategories);
const allowedFields = new Set([
  'targetType',
  'targetId',
  'reasonCategory',
  'explanation',
  'immediateChildSafetyRisk',
]);

function invalid(message) {
  return new AdministrationError({ code: 'VALIDATION_FAILED', message, statusCode: 400 });
}

export function reportSubmissionBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw invalid('A JSON object is required.');
  }
  if (Object.keys(body).some((field) => !allowedFields.has(field))) {
    throw invalid('The request contains unsupported fields.');
  }
  if (!targetTypes.has(body.targetType)) throw invalid('targetType is invalid.');
  if (typeof body.targetId !== 'string' || !/^[a-f\d]{24}$/i.test(body.targetId)) {
    throw invalid('A valid target ID is required.');
  }
  if (!reasonCategories.has(body.reasonCategory)) throw invalid('reasonCategory is invalid.');
  if (body.explanation !== undefined && typeof body.explanation !== 'string') {
    throw invalid('explanation must be a string.');
  }
  if (body.immediateChildSafetyRisk !== undefined && typeof body.immediateChildSafetyRisk !== 'boolean') {
    throw invalid('immediateChildSafetyRisk must be a boolean.');
  }

  const immediateChildSafetyRisk = body.immediateChildSafetyRisk ?? false;
  return {
    targetType: body.targetType,
    targetId: body.targetId,
    reasonCategory: body.reasonCategory,
    explanation: body.explanation,
    immediateChildSafetyRisk,
    handlingLevel: assignReportHandlingLevel({
      reasonCategory: body.reasonCategory,
      immediateChildSafetyRisk,
    }),
  };
}
