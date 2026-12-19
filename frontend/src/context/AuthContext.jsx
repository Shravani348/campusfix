import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api";
import {
  clearStoredSession,
  isTokenExpired,
  normalizeRole,
  parseJwtPayload,
  readStoredUser,
} from "../utils/auth";

// Share authentication data across the application.
const AuthContext = createContext(null);

// Provide authentication functions and user state to child components.
export function AuthProvider({ children }) {
  // Restore the saved session only if a non-expired token exists.
  const [token, setToken] = useState(() => {
    const savedToken = localStorage.getItem("campusfix_token");
    if (!savedToken || isTokenExpired(savedToken)) {
      clearStoredSession();
      return null;
    }
    return savedToken;
  });

  const [user, setUser] = useState(() => {
    const savedToken = localStorage.getItem("campusfix_token");
    if (!savedToken || isTokenExpired(savedToken)) {
      return null;
    }
    return readStoredUser();
  });

  // Track initial backend session verification.
  const [loading, setLoading] = useState(() => Boolean(token));
  const [sessionExpired, setSessionExpired] = useState(false);

  // Clear the current session cleanly.
  const logout = useCallback((options = {}) => {
    clearStoredSession();
    setToken(null);
    setUser(null);
    setSessionExpired(Boolean(options.expired));
  }, []);

  // Save the authenticated user and token with normalized role.
  const saveSession = useCallback((data) => {
    const normalizedRole = normalizeRole(data?.user?.role);

    if (!data?.token || !data?.user || !normalizedRole) {
      throw new Error("Invalid authentication response from server");
    }

    const normalizedUser = {
      ...data.user,
      role: normalizedRole,
    };

    localStorage.setItem("campusfix_token", data.token);
    localStorage.setItem("campusfix_user", JSON.stringify(normalizedUser));

    setToken(data.token);
    setUser(normalizedUser);
    setSessionExpired(false);
    setLoading(false);

    return {
      ...data,
      user: normalizedUser,
    };
  }, []);

  // Listen for 401 responses dispatched by the Axios response interceptor.
  useEffect(() => {
    const handleUnauthorized = () => {
      if (localStorage.getItem("campusfix_token")) {
        logout({ expired: true });
      }
    };

    window.addEventListener("campusfix:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("campusfix:unauthorized", handleUnauthorized);
    };
  }, [logout]);

  // Verify the restored session with MongoDB so stale or tampered localStorage roles cannot persist.
  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      if (!token) {
        if (active) setLoading(false);
        return;
      }

      if (isTokenExpired(token)) {
        if (active) {
          logout({ expired: true });
          setLoading(false);
        }
        return;
      }

      try {
        const response = await api.get("/auth/me");
        const serverUser = response.data?.user;
        const serverRole = normalizeRole(serverUser?.role);
        const tokenPayload = parseJwtPayload(token);
        const tokenRole = normalizeRole(tokenPayload?.role);

        if (!serverUser || !serverRole || (tokenRole && tokenRole !== serverRole)) {
          // Force re-login if the account role changed since the JWT was issued.
          if (active) logout({ expired: true });
          return;
        }

        const normalizedUser = {
          ...serverUser,
          role: serverRole,
        };

        if (active) {
          localStorage.setItem("campusfix_user", JSON.stringify(normalizedUser));
          setUser(normalizedUser);
        }
      } catch (err) {
        if (active && err.response?.status === 401) {
          logout({ expired: true });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    verifySession();

    return () => {
      active = false;
    };
  }, [token, logout]);

  // Authenticate an existing user.
  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    return saveSession(response.data);
  };

  // Register a new reporter account.
  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);
    return saveSession(response.data);
  };

  const clearSessionExpired = useCallback(() => {
    setSessionExpired(false);
  }, []);

  // Make authentication data available throughout the app.
  const value = {
    user,
    token,
    loading,
    sessionExpired,
    isAuthenticated: Boolean(token && user && !isTokenExpired(token)),
    login,
    register,
    logout,
    clearSessionExpired,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for accessing authentication functionality.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }

  return context;
}
