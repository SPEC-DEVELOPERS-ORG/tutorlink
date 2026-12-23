import { accountId, listFilters, statusBody, warningBody } from './adminAccountValidation.js';

export default function createAdminAccountController({ service }) {
  return {
    async listUsers(request, response) {
      const result = await service.listUsers(listFilters(request.query));
      return response.status(200).json({ success: true, data: result });
    },

    async getUser(request, response) {
      const user = await service.getUser(accountId(request.params.id));
      return response.status(200).json({ success: true, data: user });
    },

    async getWarnings(request, response) {
      const warnings = await service.getWarnings(accountId(request.params.id));
      return response.status(200).json({ success: true, data: warnings });
    },

    async issueWarning(request, response) {
      const input = warningBody(request.body);
      const warning = await service.issueWarning({
        actorUserId: request.auth.userId,
        userId: accountId(request.params.id),
        ...input,
      });
      return response.status(201).json({ success: true, data: warning });
    },

    async changeUserStatus(request, response) {
      const input = statusBody(request.body);
      const user = await service.changeUserStatus({
        actorUserId: request.auth.userId,
        userId: accountId(request.params.id),
        ...input,
      });
      return response.status(200).json({ success: true, data: user });
    },
  };
}
