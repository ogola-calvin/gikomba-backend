import React, { createContext, useContext, useState, useEffect } from "react";
import { authService } from "../services/auth";
import { Spinner } from "../components/ui/Spinner";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const response = await authService.getCurrentUser();
        console.log("Get current user response:", response);
        // Handle nested data structure
        const userData =
          response.data?.data?.user || response.data?.user || response.user;
        setUser(userData);
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      localStorage.removeItem("token");
    } finally {
      setLoading(false);
    }
  };

  // Google OAuth login
  const login = async (googleToken) => {
    try {
      setError(null);
      const response = await authService.googleLogin(googleToken);
      console.log("Google login response:", response);

      // Extract token and user from the response
      const responseData = response.data?.data || response.data;
      const token = responseData.token;
      const userData = responseData.user;

      if (!token) {
        throw new Error("No token received from server");
      }

      localStorage.setItem("token", token);
      setUser(userData);

      return userData;
    } catch (error) {
      const message =
        error.response?.data?.message || error.message || "Google login failed";
      setError(message);
      throw new Error(message);
    }
  };

  // Email/Password login
  const loginWithEmail = async (email, password) => {
    try {
      setError(null);
      const response = await authService.emailLogin(email, password);
      console.log("Full login response:", response);
      console.log("Response data:", response.data);

      // The response structure is: { statusCode: 200, data: { token, user }, message: "Success" }
      // So we need: response.data.data.token or response.data.token
      let token, userData;

      if (response.data?.data?.token) {
        // If nested: response.data.data.token
        token = response.data.data.token;
        userData = response.data.data.user;
      } else if (response.data?.token) {
        // If direct: response.data.token
        token = response.data.token;
        userData = response.data.user;
      } else if (response.token) {
        // If at top level
        token = response.token;
        userData = response.user;
      } else {
        console.error("Unexpected response structure:", response);
        throw new Error("Invalid response format from server");
      }

      if (!token) {
        throw new Error("No token received from server");
      }

      console.log("Token extracted:", token.substring(0, 30) + "...");
      console.log("User extracted:", userData);

      // Store token
      localStorage.setItem("token", token);

      // Set user state
      setUser(userData);

      return userData;
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Invalid email or password";
      setError(message);
      console.error("Email login failed:", error);
      throw new Error(message);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
    window.location.href = "/login";
  };

  const value = {
    user,
    loading,
    error,
    login,
    loginWithEmail,
    logout,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
    isWarehouse: user?.role === "warehouse",
    isAgent: user?.role === "agent",
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Spinner size="lg" />
      </div>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
