export const documentTypesByCategory = Object.freeze({
  CurrentUniversityStudent: Object.freeze([
    'StudentEnrollmentProof',
    'AcademicTranscript',
  ]),
  UniversityGraduate: Object.freeze([
    'DegreeCertificate',
    'AcademicTranscript',
  ]),
  QualifiedTeacher: Object.freeze([
    'TeachingQualificationCertificate',
    'DegreeCertificate',
  ]),
});

export const documentTypes = Object.freeze(
  [...new Set(Object.values(documentTypesByCategory).flat())],
);