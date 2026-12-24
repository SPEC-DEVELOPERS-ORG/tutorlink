export default function createReportSubmissionController({ service }) {
  return {
    async createReport(request, response) {
      const report = await service.createReport({
        reporterUserId: request.auth.userId,
        body: request.body,
      });
      return response.status(201).json({ success: true, data: report });
    },
  };
}
