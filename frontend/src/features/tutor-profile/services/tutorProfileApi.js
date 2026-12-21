import { apiRequest } from '../../../services/apiClient';

const ROOT = '/tutors/me';

export const tutorProfileApi = {
  get: () => apiRequest(ROOT),
  create: (profile) => apiRequest(ROOT, { method: 'POST', body: profile }),
  update: (profile) => apiRequest(ROOT, { method: 'PATCH', body: profile }),
  submit: () => apiRequest(`${ROOT}/submit`, { method: 'POST', body: {} }),
  status: () => apiRequest(`${ROOT}/review-status`),
  documents: () => apiRequest(`${ROOT}/documents`),
  uploadDocument: (asset, documentType) => {
    const data = new FormData();
    data.append('documentType', documentType);
    if (asset.file) {
      data.append('file', asset.file);
    } else {
      data.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType || 'application/octet-stream',
      });
    }
    return apiRequest(`${ROOT}/documents`, { method: 'POST', body: data });
  },
};
