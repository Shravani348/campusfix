import { useEffect } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import "./Toast.css";

// Dismissible toast notification for success and error feedback.
function Toast({ toast, onClose, duration = 4500 }) {
  useEffect(() => {
    if (!toast?.message) return;

    const timer = window.setTimeout(() => {
      onClose?.();
    }, duration);

    return () => window.clearTimeout(timer);
  }, [toast, duration, onClose]);

  if (!toast?.message) return null;

  const isError = toast.type === "error";

  return (
    <div
      className={`cf-toast ${isError ? "cf-toast-error" : "cf-toast-success"}`}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
    >
      {isError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      <span className="cf-toast-message">{toast.message}</span>
      <button
        type="button"
        className="cf-toast-close"
        onClick={onClose}
        aria-label="Dismiss notification"
      >
        <X size={16} />
      </button>
    </div>
  );
}

export default Toast;
