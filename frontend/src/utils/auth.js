// Shared authentication and role-routing helpers for CampusFix.

export const VALID_ROLES = ["reporter", "technician", "admin"];

export const DASHBOARD_BY_ROLE = {
  reporter: "/reporter",
  technician: "/technician",
  admin: "/admin",
};

export const ROLE_LABELS = {
  reporter: "Reporter",
  technician: "Technician",
  admin: "Administrator",
};

export const PORTAL_LABELS = {
  reporter: "Reporter Portal",
  technician: "Technician Portal",
  admin: "Administrator Portal",
};

// Normalize role strings safely without permitting unknown roles.
export function normalizeRole(role) {
  if (typeof role !== "string") return "";

  const normalized = role.trim().toLowerCase();
  return VALID_ROLES.includes(normalized) ? normalized : "";
}

// Map a valid role to its default dashboard path.
export function getDashboardPathByRole(role) {
  const normalized = normalizeRole(role);
  return DASHBOARD_BY_ROLE[normalized] || "/login";
}

// Return a human-readable label for an account role.
export function formatRoleLabel(role) {
  const normalized = normalizeRole(role);
  return ROLE_LABELS[normalized] || "User";
}

// Return the topbar portal title for an account role.
export function formatPortalLabel(role) {
  const normalized = normalizeRole(role);
  return PORTAL_LABELS[normalized] || "Workspace";
}

// Check whether a URL path belongs to the given role's workspace.
export function isPathAllowedForRole(pathname, role) {
  if (typeof pathname !== "string" || !pathname.startsWith("/")) {
    return false;
  }

  const normalized = normalizeRole(role);
  if (!normalized) return false;

  const prefix = `/${normalized}`;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// Decode a JWT payload strictly for client-side UX expiration checks.
// Security verification is always enforced by the backend API.
export function parseJwtPayload(token) {
  if (typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    return JSON.parse(window.atob(padded));
  } catch {
    return null;
  }
}

// Return true if the JWT is missing, malformed, or past its expiry claim.
export function isTokenExpired(token) {
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== "number") {
    return true;
  }

  return payload.exp * 1000 <= Date.now();
}

// Read and normalize a stored user object from localStorage.
export function readStoredUser() {
  try {
    const raw = localStorage.getItem("campusfix_user");
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      localStorage.removeItem("campusfix_user");
      return null;
    }

    const normalizedRole = normalizeRole(parsed.role);
    if (!normalizedRole) {
      localStorage.removeItem("campusfix_user");
      return null;
    }

    return {
      ...parsed,
      role: normalizedRole,
    };
  } catch {
    localStorage.removeItem("campusfix_user");
    return null;
  }
}

// Remove stored authentication credentials from localStorage.
export function clearStoredSession() {
  localStorage.removeItem("campusfix_token");
  localStorage.removeItem("campusfix_user");
}
