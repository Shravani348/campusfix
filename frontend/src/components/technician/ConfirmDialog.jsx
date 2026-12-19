import { useEffect } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Play, RefreshCw, X } from "lucide-react";
import "./ConfirmDialog.css";

// Accessible confirmation dialog for technician status transitions.
function ConfirmDialog({
  open,
  title,
  description,
  ticketId,
  ticketTitle,
  fromStatusLabel,
  toStatusLabel,
  confirmLabel = "Confirm",
  confirmVariant = "primary",
  note,
  loading = false,
  onConfirm,
  onCancel,
}) {
  // Close on Escape key when not actively submitting a request.
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !loading) {
        onCancel?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const isResolve = confirmVariant === "success";

  return (
    <div
      className="confirm-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
      onClick={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel?.();
        }
      }}
    >
      <div className="confirm-dialog-panel">
        <div className="confirm-dialog-header">
          <div className={`confirm-dialog-icon ${isResolve ? "success" : "primary"}`}>
            {isResolve ? <CheckCircle2 size={22} /> : <Play size={20} />}
          </div>

          <button
            type="button"
            className="confirm-dialog-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
          >
            <X size={18} />
          </button>
        </div>

        <h3 id="confirm-dialog-title">{title}</h3>
        <p id="confirm-dialog-description" className="confirm-dialog-description">
          {description}
        </p>

        {(ticketTitle || ticketId) && (
          <div className="confirm-dialog-ticket">
            {ticketId && <span className="confirm-dialog-ticket-id">{ticketId}</span>}
            {ticketTitle && <strong>{ticketTitle}</strong>}

            {fromStatusLabel && toStatusLabel && (
              <div className="confirm-dialog-transition">
                <span>{fromStatusLabel}</span>
                <ArrowRight size={14} />
                <strong className={isResolve ? "transition-resolved" : "transition-progress"}>
                  {toStatusLabel}
                </strong>
              </div>
            )}
          </div>
        )}

        <div className="confirm-dialog-note">
          <AlertCircle size={15} />
          <span>
            {note ||
              (isResolve
                ? "Once resolved, you will no longer be able to modify this complaint."
                : "This action will be recorded in the complaint activity log.")}
          </span>
        </div>

        <div className="confirm-dialog-actions">
          <button
            type="button"
            className="confirm-btn-cancel"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`confirm-btn-submit ${isResolve ? "success" : "primary"}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading && <RefreshCw size={15} className="spin-icon" />}
            {loading ? "Updating..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
