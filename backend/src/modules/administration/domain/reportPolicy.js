const handlingLevelByCategory = Object.freeze({
  misleading_profile: 1,
  inappropriate_review: 1,
  spam: 1,
  harassment: 2,
  safety_concern: 2,
  suspected_abuse: 3,
  other: 1,
});

export const reportReasonCategories = Object.freeze(Object.keys(handlingLevelByCategory));

export function assignReportHandlingLevel({ reasonCategory, immediateChildSafetyRisk = false }) {
  if (typeof immediateChildSafetyRisk !== 'boolean') {
    throw new TypeError('immediateChildSafetyRisk must be a boolean.');
  }
  if (!Object.hasOwn(handlingLevelByCategory, reasonCategory)) {
    throw new TypeError('The report reason category is invalid.');
  }
  return immediateChildSafetyRisk ? 3 : handlingLevelByCategory[reasonCategory];
}
