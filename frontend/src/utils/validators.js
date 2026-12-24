import { isValidEthiopianPhone, normalizePhoneInput } from './phone';

export function validateLoginForm(phoneNumber, password) {
  const errors = {};
  const cleaned = normalizePhoneInput(phoneNumber);
  if (!cleaned) {
    errors.phoneNumber = 'Phone number is required.';
  } else if (!isValidEthiopianPhone(cleaned)) {
    errors.phoneNumber = 'Enter a valid Ethiopian phone number (e.g., 0911223344).';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  return errors;
}

export function validateRegisterForm({ fullName, phoneNumber, password, confirmPassword, role, category }) {
  const errors = {};
  if ((fullName || '').trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  const cleaned = normalizePhoneInput(phoneNumber);
  if (!cleaned) {
    errors.phoneNumber = 'Phone number is required.';
  } else if (!isValidEthiopianPhone(cleaned)) {
    errors.phoneNumber = 'Enter a valid Ethiopian phone number (e.g., 0911223344).';
  }
  if (!password || password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (role === 'tutor' && !category) errors.category = 'Select your tutor eligibility category.';
  return errors;
}

export function validateRegisterAcknowledgments(role, acknowledgments) {
  const errors = {};

  const requiredParent = ['termsAccepted', 'privacyAccepted', 'learnerDataConsent'];
  const requiredTutor = ['termsAccepted', 'privacyAccepted', 'conductAccepted', 'ageConfirmed'];
  const required = role === 'tutor' ? requiredTutor : requiredParent;

  required.forEach((field) => {
    if (!acknowledgments[field]) {
      errors[field] = `You must accept ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}.`;
    }
  });

  return errors;
}

export function validateChangePassword({ currentPassword, newPassword, confirmPassword }) {
  const errors = {};
  if (!currentPassword) errors.currentPassword = 'Current password is required.';
  if (!newPassword || newPassword.length < 6) {
    errors.newPassword = 'New password must be at least 6 characters.';
  }
  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your new password.';
  } else if (newPassword !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  return errors;
}

export function validateParentProfile({ fullName, email }) {
  const errors = {};
  if ((fullName || '').trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  return errors;
}

export function validateTutorProfile(input) {
  const errors = {};
  if (!(input.category || '').trim()) errors.category = 'Select a tutor eligibility category.';
  if (!(input.neighborhood || '').trim()) errors.neighborhood = 'Select a Jimma neighborhood.';
  if (!input.subjects || input.subjects.length === 0) errors.subjects = 'Select at least one subject.';
  if (!input.gradeLevels || input.gradeLevels.length === 0) {
    errors.gradeLevels = 'Select at least one grade level.';
  }
  if (!input.languages || input.languages.length === 0) {
    errors.languages = 'Select at least one language.';
  }
  if (!input.availability || input.availability.length === 0) {
    errors.availability = 'Select your availability.';
  }
  const rate = Number(input.hourlyRateEtb);
  if (!Number.isFinite(rate) || rate <= 0) {
    errors.hourlyRateEtb = 'Enter a valid hourly rate in ETB.';
  }
  if ((input.education || '').trim().length < 3) {
    errors.education = 'Enter your education qualification.';
  }
  if (!(input.institution || '').trim()) errors.institution = 'Enter your school or institution.';
  const years = Number(input.experienceYears);
  if (!Number.isFinite(years) || years < 0 || years > 60) {
    errors.experienceYears = 'Enter valid years of experience (0-60).';
  }
  if ((input.bio || '').trim().length < 20) {
    errors.bio = 'Write a brief bio of at least 20 characters.';
  }
  return errors;
}

export function validateTutoringRequest(input) {
  const errors = {};
  if (!(input.studentGrade || '').trim()) errors.studentGrade = 'Select the student grade level.';
  if (!input.subjects || input.subjects.length === 0) {
    errors.subjects = 'Select at least one subject.';
  }
  if (!(input.preferredSchedule || '').trim()) {
    errors.preferredSchedule = 'Select a preferred schedule.';
  }
  if (!(input.neighborhood || '').trim()) errors.neighborhood = 'Select your neighborhood.';
  if ((input.exactServiceAddress || '').trim().length < 5) {
    errors.exactServiceAddress =
      'Enter your exact home/service address (kept private until the arrangement is accepted).';
  }
  if (input.offeredRateEtb && String(input.offeredRateEtb).trim()) {
    const num = Number(input.offeredRateEtb);
    if (!Number.isFinite(num) || num <= 0) {
      errors.offeredRateEtb = 'Offered rate must be a positive ETB amount.';
    }
  }
  return errors;
}

export function validateReviewInput(rating) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return 'Please select a star rating from 1 to 5.';
  }
  return null;
}

export function validateReportInput(description) {
  if ((description || '').trim().length < 10) {
    return 'Please describe the issue with at least 10 characters.';
  }
  return null;
}
