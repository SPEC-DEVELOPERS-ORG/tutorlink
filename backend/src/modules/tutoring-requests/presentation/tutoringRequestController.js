export default function createTutoringRequestController({ service }) {
  function respond(operation) {
    return async (request, response, next) => {
      try {
        const data = await operation(request);
        response.set('Cache-Control', 'no-store');
        return response.status(data?.statusCode ?? 200).json({
          success: true,
          data: data?.statusCode ? data.data : data,
        });
      } catch (error) {
        return next(error);
      }
    };
  }

  return {
    create: respond(async (request) => ({
      statusCode: 201,
      data: await service.createRequest(request.auth.userId, request.body),
    })),
    list: async (request, response, next) => {
      try {
        const result = await service.listOwnRequests(
          request.auth.userId,
          request.auth.role,
          request.validatedRequestListQuery,
        );
        response.set('Cache-Control', 'no-store');
        return response.status(200).json({ success: true, ...result });
      } catch (error) {
        return next(error);
      }
    },
    get: respond((request) => service.getRequest(request.params.id, request.auth.userId, request.auth.role)),
    accept: respond((request) => service.acceptRequest(request.params.id, request.auth.userId)),
    decline: respond((request) => service.declineRequest(request.params.id, request.auth.userId)),
    withdraw: respond((request) => service.withdrawRequest(request.params.id, request.auth.userId)),
    cancel: respond((request) => service.cancelRequest(request.params.id, request.auth.userId, request.auth.role)),
    requestCompletion: respond((request) => service.requestCompletion(request.params.id, request.auth.userId, request.auth.role)),
    confirmCompletion: respond((request) => service.confirmCompletion(
      request.params.id, request.auth.userId, request.auth.role, request.body?.completionAttemptId,
    )),
    rejectCompletion: respond((request) => service.rejectCompletion(
      request.params.id, request.auth.userId, request.auth.role, request.body?.completionAttemptId,
    )),
    complete: respond((request) => service.requestCompletion(request.params.id, request.auth.userId, request.auth.role)),
    confirmCompletion: respond((request) => service.confirmCompletion(request.params.id, request.auth.userId, request.auth.role)),
    rejectCompletion: respond((request) => service.rejectCompletion(request.params.id, request.auth.userId, request.auth.role)),
  };
}
