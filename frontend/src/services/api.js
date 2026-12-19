import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the current JWT token to every outgoing request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("campusfix_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Notify AuthContext when an authenticated request fails due to an invalid or expired token.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";
    const isAuthAttempt =
      requestUrl.includes("/auth/login") || requestUrl.includes("/auth/register");

    if (status === 401 && !isAuthAttempt) {
      window.dispatchEvent(new CustomEvent("campusfix:unauthorized"));
    }

    return Promise.reject(error);
  }
);

export default api;
