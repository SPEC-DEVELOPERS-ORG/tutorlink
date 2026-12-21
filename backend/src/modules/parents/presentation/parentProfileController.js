export default function createParentProfileController({ parentProfileService }) {
  function authenticatedUserId(request) {
    return request.auth?.userId;
  }

  return {
    async getOwnProfile(request, response, next) {
      try {
        const profile = await parentProfileService.getOwnProfile(authenticatedUserId(request));
        return response.status(200).json({
          success: true,
          message: 'Parent profile retrieved successfully.',
          data: profile,
        });
      } catch (error) {
        return next(error);
      }
    },

    async createOwnProfile(request, response, next) {
      try {
        const profile = await parentProfileService.createOwnProfile(
          authenticatedUserId(request),
          request.validatedParentProfile,
        );
        return response.status(201).json({
          success: true,
          message: 'Parent profile created successfully.',
          data: profile,
        });
      } catch (error) {
        return next(error);
      }
    },

    async updateOwnProfile(request, response, next) {
      try {
        const profile = await parentProfileService.updateOwnProfile(
          authenticatedUserId(request),
          request.validatedParentProfile,
        );
        return response.status(200).json({
          success: true,
          message: 'Parent profile updated successfully.',
          data: profile,
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}
