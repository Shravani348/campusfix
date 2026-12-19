// Shared formatting, validation, and error helpers for Technician pages.

export const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export const ADMIN_STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "open", label: "Open" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export const PRIORITY_OPTIONS = [
  { value: "all", label: "All Priorities" },
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "electrical", label: "Electrical" },
  { value: "plumbing", label: "Plumbing" },
  { value: "cleanliness", label: "Cleanliness" },
  { value: "infrastructure", label: "Infrastructure" },
  { value: "network", label: "Network" },
  { value: "safety", label: "Safety" },
  { value: "other", label: "Other" },
];

export const STATUS_LABELS = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

const VALID_OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

// Return true if the value matches a MongoDB ObjectId string.
export function isValidTicketId(id) {
  return typeof id === "string" && VALID_OBJECT_ID_REGEX.test(id);
}

// Convert a MongoDB ObjectId into a short display ticket reference.
export function getShortTicketId(id = "") {
  if (!id || typeof id !== "string") return "N/A";
  return `#${id.slice(-8).toUpperCase()}`;
}

// Convert snake_case or lowercase values into readable labels.
export function formatLabel(value = "") {
  if (!value || typeof value !== "string") return "Not specified";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Format a date without time for card summaries.
export function formatDate(date) {
  if (!date) return "Not available";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Not available";

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// Format a date with time for detail timelines.
export function formatDateTime(date) {
  if (!date) return "Not available";

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "Not available";

  return parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

// Return the only allowed next technician status transition.
export function getNextTechnicianStatus(currentStatus) {
  if (currentStatus === "assigned") return "in_progress";
  if (currentStatus === "in_progress") return "resolved";
  return null;
}

// Convert API/network errors into safe, user-friendly messages.
export function getApiErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  if (!err?.response) {
    return "Unable to reach the server. Please check your connection and try again.";
  }

  const { status, data } = err.response;
  const serverMessage =
    typeof data?.message === "string" && data.message.trim()
      ? data.message.trim()
      : "";

  if (status === 400) {
    return serverMessage || "Invalid request. Please check your input and try again.";
  }

  if (status === 401) {
    return "Your session has expired. Please sign in again.";
  }

  if (status === 403) {
    return serverMessage || "You do not have permission to perform this action.";
  }

  if (status === 404) {
    return serverMessage || "The requested complaint could not be found.";
  }

  if (status >= 500) {
    return "A server error occurred while processing your request. Please try again shortly.";
  }

  return serverMessage || fallback;
}
