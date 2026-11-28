// ============ services/authService.js ============
import api from './api';

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  googleLogin: (idToken) => api.post('/auth/google', { idToken }),
  register: (userData) => api.post('/auth/register', userData),
  logout: () => api.post('/auth/logout'),
  getProfile: () => api.get('/users/profile'),
  myLoyalty: () => api.get('/users/loyalty'),
  updateProfile: (data) => api.put('/users/profile', data),
};
