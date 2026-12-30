import api from './api';

const absolute = (path) => `${(api.defaults.baseURL || '/api').replace(/\/$/, '')}${path}`;
const toUrl = (promise) => promise.then(r => absolute(r.data.path));

export const uploadService = {
  // customer: file transfer (see utils/chunkUploader.js)
  startFile: (body, signal) => api.post('/print-uploads/files', body, { signal }),
  putChunk: (id, index, blob, sha256, { signal, onUploadProgress }) =>
    api.put(`/print-uploads/files/${id}/chunks/${index}`, blob, {
      params: sha256 ? { sha256 } : undefined,
      headers: { 'Content-Type': 'application/octet-stream' },
      timeout: 120000, signal, onUploadProgress,
    }),
  completeFile: (id, thumb, signal) => api.post(`/print-uploads/files/${id}/complete`, { thumb }, { signal }),
  removeFile: (id) => api.delete(`/print-uploads/files/${id}`),

  submit: (body) => api.post('/print-uploads', body),
  mine: (page = 0, size = 10) => api.get('/print-uploads', { params: { page, size } }),
  myFileUrl: (id, kind) => toUrl(api.get(`/print-uploads/files/${id}/link`, { params: { kind } })),

  // admin
  list: (params) => api.get('/admin/print-uploads', { params }),
  summary: () => api.get('/admin/print-uploads/summary'),
  setStatus: (id, status) => api.put(`/admin/print-uploads/${id}/status`, { status }),
  remove: (id) => api.delete(`/admin/print-uploads/${id}`),
  /** kind: VIEW or DOWNLOAD with a file id, ZIP with the request id */
  adminUrl: (id, kind) => toUrl(api.get(`/admin/print-uploads/link/${id}`, { params: { kind } })),
};
