import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import api from "../../services/api";
import {
  STATUS_LABELS,
  formatLabel,
  getApiErrorMessage,
  getShortTicketId,
} from "../../utils/ticketFormatters.js";
import "./AssignTechnicianModal.css";

// Accessible modal for assigning or reassigning a complaint to a verified technician.
function AssignTechnicianModal({
  open,
  ticket,
  technicians = [],
  loadingTechnicians = false,
  onClose,
  onAssigned,
}) {
  const currentAssigneeId = String(ticket?.assignedTo?._id || ticket?.assignedTo || "");
  const [selectionState, setSelectionState] = useState({
    ticketKey: "",
    techId: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const inFlightRef = useRef(false);

  const ticketKey = open && ticket ? String(ticket._id) : "";
  const hasCurrentInList = technicians.some(
    (tech) => String(tech.id) === currentAssigneeId
  );
  const selectedTechId =
    selectionState.ticketKey === ticketKey
      ? selectionState.techId
      : hasCurrentInList
        ? currentAssigneeId
        : "";

  const setSelectedTechId = (techId) => {
    setSelectionState({ ticketKey, techId });
  };

  // Close with Escape when not submitting.
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open || !ticket) return null;

  const isLocked = ["resolved", "closed"].includes(ticket.status);
  const isReassign = Boolean(ticket.assignedTo);
  const selectedTech = technicians.find(
    (tech) => String(tech.id) === String(selectedTechId)
  );

  const handleAssign = async (event) => {
    event.preventDefault();
    if (inFlightRef.current || isLocked) return;

    if (!selectedTechId) {
      setError("Please select a technician before assigning.");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const response = await api.patch(`/tickets/${ticket._id}/assign`, {
        technicianId: selectedTechId,
      });

      onAssigned?.(response.data);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to assign this complaint. Please try again.")
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setError("");
    onClose?.();
  };

  return (
    <div
      className="assign-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          handleClose();
        }
      }}
    >
      <div className="assign-modal-panel">
        <div className="assign-modal-header">
          <div className="assign-modal-icon">
            <UserCheck size={21} />
          </div>

          <button
            type="button"
            className="assign-modal-close"
            onClick={handleClose}
            disabled={submitting}
            aria-label="Close assignment modal"
          >
            <X size={18} />
          </button>
        </div>

        <h3 id="assign-modal-title">
          {isReassign ? "Reassign Technician" : "Assign Technician"}
        </h3>
        <p className="assign-modal-subtitle">
          Select an available technician account to handle this campus complaint.
        </p>

        {/* Complaint summary */}
        <div className="assign-ticket-summary">
          <div className="assign-ticket-top">
            <span className="assign-ticket-id">{getShortTicketId(ticket._id)}</span>
            <span className={`admin-status-badge ${ticket.status}`}>
              {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
            </span>
          </div>
          <strong>{ticket.title}</strong>
          <span className="assign-ticket-meta">
            {[ticket.building, ticket.room].filter(Boolean).join(", ") || "Location not specified"}
            {" · "}
            {formatLabel(ticket.category)}
          </span>
          {ticket.assignedTo?.name && (
            <span className="assign-current-assignee">
              Currently assigned to: <strong>{ticket.assignedTo.name}</strong>
            </span>
          )}
        </div>

        {isLocked ? (
          <div className="assign-modal-alert warning" role="alert">
            <AlertCircle size={17} />
            <span>
              Resolved or closed complaints cannot be assigned to a technician.
            </span>
          </div>
        ) : (
          <form onSubmit={handleAssign}>
            {error && (
              <div className="assign-modal-alert error" role="alert">
                <AlertCircle size={17} />
                <span>{error}</span>
              </div>
            )}

            <div className="assign-field">
              <label htmlFor="technician-select">Available Technicians</label>

              {loadingTechnicians ? (
                <div className="assign-loading-row">
                  <RefreshCw size={15} className="spin-icon" />
                  <span>Loading technicians...</span>
                </div>
              ) : technicians.length === 0 ? (
                <div className="assign-modal-alert warning">
                  <AlertCircle size={17} />
                  <span>
                    No technician accounts found. Create a user with role{" "}
                    <strong>technician</strong> first.
                  </span>
                </div>
              ) : (
                <select
                  id="technician-select"
                  value={selectedTechId}
                  onChange={(event) => {
                    setSelectedTechId(event.target.value);
                    setError("");
                  }}
                  disabled={submitting}
                  required
                >
                  <option value="">Choose a technician...</option>
                  {technicians.map((tech) => (
                    <option key={tech.id} value={tech.id}>
                      {tech.name} ({tech.email}) — {tech.activeCount ?? 0} active
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedTech && (
              <div className="assign-selected-card">
                <div className="assign-selected-avatar">
                  <Wrench size={16} />
                </div>
                <div className="assign-selected-info">
                  <strong>{selectedTech.name}</strong>
                  <span>{selectedTech.email}</span>
                </div>
                <div className="assign-selected-load">
                  <span>{selectedTech.assignedCount ?? 0} assigned</span>
                  <span>{selectedTech.inProgressCount ?? 0} in progress</span>
                </div>
              </div>
            )}

            <div className="assign-note">
              <CheckCircle2 size={14} />
              <span>
                Assigning sets the complaint status to <strong>Assigned</strong> and logs
                this action in the activity log.
              </span>
            </div>

            <div className="assign-modal-actions">
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={handleClose}
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="admin-btn-primary"
                disabled={
                  submitting ||
                  loadingTechnicians ||
                  technicians.length === 0 ||
                  !selectedTechId ||
                  (isReassign && selectedTechId === currentAssigneeId)
                }
              >
                {submitting && <RefreshCw size={15} className="spin-icon" />}
                <span>
                  {submitting
                    ? "Assigning..."
                    : isReassign
                      ? "Confirm Reassignment"
                      : "Assign Technician"}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default AssignTechnicianModal;
