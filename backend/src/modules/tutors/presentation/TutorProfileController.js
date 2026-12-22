export default function createTutorProfileController({ service }) {
  const run = (handler) => async (req, res, next) => {
    try { const result = await handler(req); res.status(200).json({ success: true, data: result }); }
    catch (error) { next(error); }
  };
  return {
    create: run((req) => service.create(req.auth.userId, req.body)),
    getMine: run((req) => service.getMine(req.auth.userId)),
    update: run((req) => {
      const { documentChanges, ...profile } = req.body ?? {};
      return service.update(req.auth.userId, profile, documentChanges);
    }),
    submit: run((req) => service.submit(req.auth.userId)),
    reviewStatus: run((req) => service.reviewStatus(req.auth.userId)),
    pending: run(() => service.pending()),
    decide: run((req) => service.decide(req.auth.userId, req.params.id, req.body?.decision, req.body?.reason, req.body?.submissionEventId)),
    decideRevision: run((req) => service.decideRevision(req.auth.userId, req.params.id, req.body?.decision, req.body?.reason, req.body?.submissionEventId)),
  };
}
