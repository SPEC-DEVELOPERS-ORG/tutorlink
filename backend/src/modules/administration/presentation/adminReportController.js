import { reportListFilters } from './adminReportValidation.js';

export default function createAdminReportController({ service }) {
  return {
    async listReports(request, response) {
      const result = await service.listReports(reportListFilters(request.query));
      return response.status(200).json({ success: true, data: result });
    },
  };
}
