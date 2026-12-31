import api, { tokenStore } from './api';

// Visitors upload without an account. A random key kept in this browser is what lets them continue an
// upload and see their own files later. Logged-in customers don't send it: the account owns their files.
const GUEST_KEY = 'dc_upload_key';
let guestKey = null;
const readGuestKey = () => {
  if (!guestKey) { try { guestKey = localStorage.getItem(GUEST_KEY); } catch { /* storage blocked */ } }
  return guestKey;
};
const makeGuestKey = () => {
  guestKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(GUEST_KEY, guestKey); } catch { /* works until the page is closed */ }
  return guestKey;
};
const owner = () => (tokenStore.getRefresh() ? {} : { 'X-Guest-Key': readGuestKey() || makeGuestKey() });
/** False for a visitor who never uploaded, so the page doesn't ask for a list that must be empty. */
export const hasUploadHistory = () => !!(tokenStore.getRefresh() || readGuestKey());

const absolute = (path) => `${(api.defaults.baseURL || '/api').replace(/\/$/, '')}${path}`;
const toUrl = (promise) => promise.then(r => absolute(r.data.path));

export const uploadService = {
  // customer: file transfer (see utils/chunkUploader.js)
  startFile: (body, signal) => api.post('/print-uploads/files', body, { signal, headers: owner() }),
  putChunk: (id, index, blob, sha256, { signal, onUploadProgress }) =>
    api.put(`/print-uploads/files/${id}/chunks/${index}`, blob, {
      params: sha256 ? { sha256 } : undefined,
      headers: { 'Content-Type': 'application/octet-stream', ...owner() },
      timeout: 120000, signal, onUploadProgress,
    }),
  completeFile: (id, thumb, signal) => api.post(`/print-uploads/files/${id}/complete`, { thumb }, { signal, headers: owner() }),
  removeFile: (id) => api.delete(`/print-uploads/files/${id}`, { headers: owner() }),

  submit: (body) => api.post('/print-uploads', body, { headers: owner() }),
  mine: (page = 0, size = 10) => api.get('/print-uploads', { params: { page, size }, headers: owner() }),
  myFileUrl: (id, kind) => toUrl(api.get(`/print-uploads/files/${id}/link`, { params: { kind }, headers: owner() })),

  // admin
  list: (params) => api.get('/admin/print-uploads', { params }),
  summary: () => api.get('/admin/print-uploads/summary'),
  setStatus: (id, status) => api.put(`/admin/print-uploads/${id}/status`, { status }),
  remove: (id) => api.delete(`/admin/print-uploads/${id}`),
  /** kind: VIEW or DOWNLOAD with a file id, ZIP with the request id */
  adminUrl: (id, kind) => toUrl(api.get(`/admin/print-uploads/link/${id}`, { params: { kind } })),
};
