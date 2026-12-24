import { reportDecisionBody, reportListFilters } from './adminReportValidation.js';

export default function createAdminReportController({ service }) {
  return {
    async listReports(request, response) {
      const result = await service.listReports(reportListFilters(request.query));
      return response.status(200).json({ success: true, data: result });
    },
    async handleReport(request, response) {
      const result = await service.handleReport({
        actorUserId: request.auth.userId,
        reportId: request.params.id,
        ...reportDecisionBody(request.body),
      });
      return response.status(200).json({ success: true, data: result });
    },
    async getStatistics(request, response) {
      const result = await service.getStatistics();
      return response.status(200).json({ success: true, data: result });
    },
  };
}
