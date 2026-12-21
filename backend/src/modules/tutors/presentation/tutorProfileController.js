export default function createTutorProfileController({ tutorProfileService }) {
  function authenticatedUserId(request) {
    return request.auth?.userId;
  }

  return {
    async getOwnProfile(request, response, next) {
      try {
        const profile = await tutorProfileService.getOwnProfile(authenticatedUserId(request));
        return response.status(200).json({
          success: true,
          message: 'Tutor profile retrieved successfully.',
          data: profile,
        });
      } catch (error) {
        return next(error);
      }
    },

    async createOwnProfile(request, response, next) {
      try {
        const profile = await tutorProfileService.createOwnProfile(
          authenticatedUserId(request),
          request.validatedTutorProfile,
        );
        return response.status(201).json({
          success: true,
          message: 'Tutor profile created successfully.',
          data: profile,
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}
