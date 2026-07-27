// src/services/api.js
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// Inventory API
export const inventoryApi = {
  getAll: (params) => api.get("/api/inventory", { params }),
  getById: (id) => api.get(`/api/inventory/${id}`),
  restock: (id, data) => api.post(`/api/inventory/${id}/restock`, data),
  getLowStock: () => api.get("/api/inventory/low-stock"),
  getByProduct: (productId) => api.get(`/api/inventory/product/${productId}`),
};

// Reservation API
export const reservationApi = {
  create: (data) => api.post("/api/reservations", data),
  getAll: (params) => api.get("/api/reservations", { params }),
  getById: (id) => api.get(`/api/reservations/${id}`),
  cancel: (id) => api.put(`/api/reservations/${id}/cancel`),
  convert: (id) => api.put(`/api/reservations/${id}/convert`),
  getActive: () => api.get("/api/reservations/active"),
  getExpiring: (hours) => api.get(`/api/reservations/expiring?hours=${hours}`),
};

// Order API
export const orderApi = {
  create: (data) => api.post("/api/orders", data),
  getAll: (params) => api.get("/api/orders", { params }),
  getById: (id) => api.get(`/api/orders/${id}`),
  updateStatus: (id, status) => api.put(`/api/orders/${id}/status`, { status }),
};

// Dashboard API
export const dashboardApi = {
  getStats: () => api.get("/api/dashboard/stats"),
  getRevenueData: (days) => api.get(`/api/dashboard/revenue?days=${days}`),
  getTopProducts: () => api.get("/api/dashboard/top-products"),
  getRecentActivity: () => api.get("/api/dashboard/recent-activity"),
};

// Report API
export const reportApi = {
  getSalesSummary: (params) =>
    api.get("/api/reports/sales-summary", { params }),
  getStockMovement: (params) =>
    api.get("/api/reports/stock-movement", { params }),
  getReservationReport: (params) =>
    api.get("/api/reports/reservations", { params }),
};

export default api;
