// ============ services/adminService.js ============
import api from './api';

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.append(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const adminService = {
  analytics: () => api.get('/admin/analytics'),
  legacyDashboard: () => api.get('/admin/dashboard'),

  // counter billing
  createBill: (data) => api.post('/admin/pos/bills', data),
  bills: (params) => api.get(`/admin/pos/bills${qs(params)}`),
  bill: (id) => api.get(`/admin/pos/bills/${id}`),
  updateBill: (id, data) => api.put(`/admin/pos/bills/${id}`, data),
  markLoyaltyMessage: (id) => api.post(`/admin/pos/bills/${id}/loyalty-message`),
  recordPayment: (id, data) => api.post(`/admin/pos/bills/${id}/payments`, data),
  voidBill: (id, reason) => api.post(`/admin/pos/bills/${id}/void`, { reason }),
  dues: () => api.get('/admin/pos/dues'),
  manualDue: (data) => api.post('/admin/pos/dues/manual', data),
  billDiscount: (billId, amount, note) => api.post(`/admin/pos/bills/${billId}/discount`, { amount, note: note || null }),
  setDueDate: (billId, dueDate) => api.put(`/admin/pos/bills/${billId}/due-date`, { dueDate: dueDate || null }),
  ledger: (phone) => api.get(`/admin/pos/customers/${encodeURIComponent(phone)}/ledger`),
  markReminded: (phone) => api.post(`/admin/pos/customers/${encodeURIComponent(phone)}/reminded`),
  customerName: (phone) => api.get(`/admin/pos/customers/${encodeURIComponent(phone)}/name`),
  billingCustomers: () => api.get('/admin/pos/customers'),
  searchCustomers: (q, limit = 10) => api.get(`/admin/pos/customers/search${qs({ q, limit })}`),
  customerBills: (phone) => api.get(`/admin/pos/customers/${encodeURIComponent(phone)}/bills`),
  collectFromCustomer: (phone, data) => api.post(`/admin/pos/customers/${encodeURIComponent(phone)}/payments`, data),

  // customer advance (money the shop is holding)
  advances: () => api.get('/admin/pos/advances'),
  advanceBalance: (phone) => api.get(`/admin/pos/customers/${encodeURIComponent(phone)}/advance`),
  changeAdvance: (phone, data) => api.post(`/admin/pos/customers/${encodeURIComponent(phone)}/advance`, data),

  // loyalty points
  loyaltySettings: () => api.get('/admin/loyalty/settings'),
  saveLoyaltySettings: (data) => api.put('/admin/loyalty/settings', data),
  loyaltyCustomers: (params) => api.get(`/admin/loyalty/customers${qs(params)}`),
  loyaltyCustomer: (phone) => api.get(`/admin/loyalty/customers/${encodeURIComponent(phone)}`),
  loyaltyGifts: (activeOnly = false) => api.get(`/admin/loyalty/gifts${activeOnly ? '?activeOnly=true' : ''}`),
  addLoyaltyGift: (data) => api.post('/admin/loyalty/gifts', data),
  updateLoyaltyGift: (id, data) => api.put(`/admin/loyalty/gifts/${id}`, data),
  deleteLoyaltyGift: (id) => api.delete(`/admin/loyalty/gifts/${id}`),
  giveLoyaltyGift: (phone, data) => api.post(`/admin/loyalty/customers/${encodeURIComponent(phone)}/gift`, data),
  adjustLoyalty: (phone, data) => api.post(`/admin/loyalty/customers/${encodeURIComponent(phone)}/adjust`, data),

  // expenses
  expenses: (params) => api.get(`/admin/expenses${qs(params)}`),
  createExpense: (data) => api.post('/admin/expenses', data),
  updateExpense: (id, data) => api.put(`/admin/expenses/${id}`, data),
  deleteExpense: (id) => api.delete(`/admin/expenses/${id}`),

  // customers
  users: (page = 0, size = 50) => api.get(`/admin/users?page=${page}&size=${size}`),
  toggleUser: (id) => api.put(`/admin/users/${id}/toggle-status`),
  setUserPhone: (id, phone) => api.put(`/admin/users/${id}/phone`, { phone }),

  // products
  lookup: (code) => api.get(`/products/lookup/${encodeURIComponent(code)}`),
  searchProducts: (params) => api.get(`/products/search${qs(params)}`),
  categories: () => api.get('/categories'),
  allCategories: () => api.get('/categories/all?page=0&size=500'),

  // Customise Display (poster store settings per category)
  displays: () => api.get('/admin/display'),
  display: (categoryId) => api.get(`/admin/display/${categoryId}`),
  saveDisplay: (categoryId, enabled, config) => api.put(`/admin/display/${categoryId}`, { enabled, config }),
  deleteDisplay: (categoryId) => api.delete(`/admin/display/${categoryId}`),
};
