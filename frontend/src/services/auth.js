import api from "./api";

export const authService = {
  // Google OAuth login
  googleLogin: (idToken) => api.post("/api/auth/google", { idToken }),

  // Email/Password login
  emailLogin: (email, password) =>
    api.post("/api/auth/login", { email, password }),

  // Get current user
  getCurrentUser: () => api.get("/api/auth/me"),

  // Register new user (admin only)
  register: (data) => api.post("/api/auth/register", data),

  // Get all agents (admin only)
  getAgents: () => api.get("/api/auth/agents"),

  // Toggle agent active status (admin only)
  toggleAgent: (id) => api.put(`/api/auth/agents/${id}/toggle`),
};
