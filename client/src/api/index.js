import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:5001/api',
});

// Add JWT to all requests
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const signup = (data) => API.post('/auth/signup', data);
export const login = (data) => API.post('/auth/login', data);
export const getMe = () => API.get('/auth/me');

// Users
export const getUsers = () => API.get('/users');
export const createUser = (data) => API.post('/users', data);
export const updateUser = (id, data) => API.put(`/users/${id}`, data);
export const deleteUser = (id) => API.delete(`/users/${id}`);

// Expenses
export const getExpenses = () => API.get('/expenses');
export const createExpense = (data) => API.post('/expenses', data);
export const getExpense = (id) => API.get(`/expenses/${id}`);
export const updateExpense = (id, data) => API.put(`/expenses/${id}`, data);
export const deleteExpense = (id) => API.delete(`/expenses/${id}`);
export const uploadReceipt = (file) => {
  const formData = new FormData();
  formData.append('receipt', file);
  return API.post('/expenses/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// Approvals
export const getPendingApprovals = () => API.get('/approvals/pending');
export const approveExpense = (id, comment) => API.post(`/approvals/${id}/approve`, { comment });
export const rejectExpense = (id, comment) => API.post(`/approvals/${id}/reject`, { comment });
export const forceApproveExpense = (id) => API.post(`/approvals/expense/${id}/force-approve`);
export const forceRejectExpense = (id) => API.post(`/approvals/expense/${id}/force-reject`);

// Rules
export const getRules = () => API.get('/rules');
export const createRule = (data) => API.post('/rules', data);
export const updateRule = (id, data) => API.put(`/rules/${id}`, data);
export const deleteRule = (id) => API.delete(`/rules/${id}`);

// Dashboard
export const getStats = () => API.get('/dashboard/stats');
export const getRiskAlerts = () => API.get('/dashboard/risk-alerts');
export const getByCategory = () => API.get('/dashboard/by-category');

// Currency
export const fetchCountries = () =>
  fetch('https://restcountries.com/v3.1/all?fields=name,currencies').then(r => r.json());

export const fetchRates = (baseCurrency) =>
  fetch(`https://api.exchangerate-api.com/v4/latest/${baseCurrency}`).then(r => r.json());

export default API;
