export default function createVerificationDocumentController({ service }) {
  return {
    async listOwnDocuments(request, response, next) {
      try {
        const documents = await service.listOwnDocuments(request.auth?.userId);
        return response.status(200).json({
          success: true,
          message: 'Tutor documents retrieved successfully.',
          data: { documents },
        });
      } catch (error) {
        return next(error);
      }
    },

    async uploadOwnDocument(request, response, next) {
      try {
        const document = await service.uploadOwnDocument(request.auth?.userId, {
          file: request.file,
          documentType: request.body?.documentType,
        });
        return response.status(201).json({
          success: true,
          message: 'Tutor document uploaded successfully.',
          data: { document },
        });
      } catch (error) {
        return next(error);
      }
    },
  };
}