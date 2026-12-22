import ParentProfileError from '../domain/ParentProfileError.js';

function profileNotFound() {
  return new ParentProfileError({
    code: 'PROFILE_NOT_FOUND',
    message: 'Parent profile not found.',
    statusCode: 404,
  });
}

function conflict() {
  return new ParentProfileError({
    code: 'CONFLICT',
    message: 'A parent profile already exists.',
    statusCode: 409,
  });
}

export function toParentProfileDto(profile) {
  if (!profile) return null;

  return {
    ...(profile.learnerGrade !== undefined ? { learnerGrade: profile.learnerGrade } : {}),
    ...(profile.subjects !== undefined ? { subjects: profile.subjects } : {}),
    ...(profile.neighborhood !== undefined ? { neighborhood: profile.neighborhood } : {}),
  };
}

export default function createParentProfileService({ ParentProfile }) {
  async function getOwnProfile(userId) {
    const profile = await ParentProfile.findOne({ userId }).lean().exec();
    if (!profile) throw profileNotFound();
    return toParentProfileDto(profile);
  }

  async function createOwnProfile(userId, profileData) {
    const existing = await ParentProfile.exists({ userId });
    if (existing) throw conflict();

    try {
      const profile = await ParentProfile.create({
        userId,
        ...profileData,
      });
      return toParentProfileDto(profile.toObject());
    } catch (error) {
      if (error?.code === 11000) throw conflict();
      throw error;
    }
  }

  async function updateOwnProfile(userId, profileData) {
    const profile = await ParentProfile.findOneAndUpdate(
      { userId },
      { $set: profileData },
      { new: true, runValidators: true, context: 'query' },
    ).lean().exec();

    if (!profile) throw profileNotFound();
    return toParentProfileDto(profile);
  }

  return {
    getOwnProfile,
    createOwnProfile,
    updateOwnProfile,
  };
}
