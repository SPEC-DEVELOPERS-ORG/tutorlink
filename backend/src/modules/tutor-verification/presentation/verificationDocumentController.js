export default function createVerificationDocumentController({ service }) {
  return {
    async streamOwnDocument(request, response, next) {
      try {
        const content = await service.getOwnDocumentContent(
          request.auth?.userId,
          request.params.docId,
        );
        response.set('Cache-Control', 'no-store');
        response.set('Content-Type', content.contentType || 'application/octet-stream');
        if (Number.isSafeInteger(content.sizeBytes)) {
          response.set('Content-Length', String(content.sizeBytes));
        }
        content.stream.on('error', next);
        return content.stream.pipe(response);
      } catch (error) {
        return next(error);
      }
    },

    async streamTutorDocument(request, response, next) {
      try {
        const content = await service.getTutorDocumentContent(
          request.params.id,
          request.params.docId,
          request.auth?.userId,
        );
        response.set('Cache-Control', 'no-store');
        response.set('Content-Type', content.contentType || 'application/octet-stream');
        if (Number.isSafeInteger(content.sizeBytes)) {
          response.set('Content-Length', String(content.sizeBytes));
        }
        content.stream.on('error', next);
        return content.stream.pipe(response);
      } catch (error) {
        return next(error);
      }
    },

    async decideTutorDocument(request, response, next) {
      try {
        const result = await service.decideDocumentVerification({
          tutorId: request.params.id,
          documentId: request.params.docId,
          actorUserId: request.auth?.userId,
          status: request.body?.status,
          credentialRevisionId: request.body?.credentialRevisionId,
        });
        response.set('Cache-Control', 'no-store');
        return response.status(200).json({ success: true, data: result });
      } catch (error) {
        return next(error);
      }
    },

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
