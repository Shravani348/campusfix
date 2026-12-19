import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MapPin,
  Play,
  RefreshCw,
  UserRound,
  Wrench,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext.jsx";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatDateTime,
  formatLabel,
  getApiErrorMessage,
  getNextTechnicianStatus,
  getShortTicketId,
  isValidTicketId,
} from "../utils/ticketFormatters.js";
import ConfirmDialog from "../components/technician/ConfirmDialog.jsx";
import Toast from "../components/technician/Toast.jsx";
import "./TechnicianTicketDetails.css";

function DetailItem({ label, value }) {
  return (
    <div className="ttd-detail-item">
      <span className="ttd-detail-label">{label}</span>
      <span className="ttd-detail-value">{value || "Not provided"}</span>
    </div>
  );
}

function TechnicianTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const inFlightRef = useRef(false);
  const currentUserId = user?.id;

  // Fetch the selected complaint from the backend API.
  const fetchTicket = useCallback(async () => {
    if (!isValidTicketId(id)) {
      setTicket(null);
      setError("Invalid ticket ID. Please open a valid complaint from your dashboard.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/tickets/${id}`);
      const fetchedTicket = response.data?.ticket;

      if (!fetchedTicket) {
        setTicket(null);
        setError("Complaint not found.");
        return;
      }

      // Defense-in-depth check alongside backend visibility filtering.
      const assignedId = fetchedTicket.assignedTo?._id || fetchedTicket.assignedTo;
      if (currentUserId && assignedId && String(assignedId) !== String(currentUserId)) {
        setTicket(null);
        setError("You are not authorized to view this complaint.");
        return;
      }

      setTicket(fetchedTicket);
    } catch (err) {
      setTicket(null);
      const status = err.response?.status;
      if (status === 404) {
        setError("This complaint was not found or is not assigned to you.");
      } else if (status === 403) {
        setError("You do not have permission to access this complaint.");
      } else {
        setError(
          getApiErrorMessage(err, "Unable to load complaint details. Please try again.")
        );
      }
    } finally {
      setLoading(false);
    }
  }, [id, currentUserId]);

  useEffect(() => {
    let active = true;

    const loadInitialTicket = async () => {
      if (!isValidTicketId(id)) {
        if (!active) return;
        setTicket(null);
        setError("Invalid ticket ID. Please open a valid complaint from your dashboard.");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(`/tickets/${id}`);
        if (!active) return;

        const fetchedTicket = response.data?.ticket;
        if (!fetchedTicket) {
          setTicket(null);
          setError("Complaint not found.");
          return;
        }

        const assignedId = fetchedTicket.assignedTo?._id || fetchedTicket.assignedTo;
        if (currentUserId && assignedId && String(assignedId) !== String(currentUserId)) {
          setTicket(null);
          setError("You are not authorized to view this complaint.");
          return;
        }

        setTicket(fetchedTicket);
        setError("");
      } catch (err) {
        if (!active) return;
        setTicket(null);
        const status = err.response?.status;
        if (status === 404) {
          setError("This complaint was not found or is not assigned to you.");
        } else if (status === 403) {
          setError("You do not have permission to access this complaint.");
        } else {
          setError(
            getApiErrorMessage(err, "Unable to load complaint details. Please try again.")
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialTicket();

    return () => {
      active = false;
    };
  }, [id, currentUserId]);

  const nextStatus = ticket ? getNextTechnicianStatus(ticket.status) : null;
  const canStart = nextStatus === "in_progress";
  const canResolve = nextStatus === "resolved";
  const isCompleted = ticket && ["resolved", "closed"].includes(ticket.status);

  // Execute the confirmed status transition.
  const handleConfirmStatusUpdate = async () => {
    if (!ticket || !nextStatus || inFlightRef.current) return;

    inFlightRef.current = true;
    setUpdating(true);

    try {
      const response = await api.patch(`/tickets/${ticket._id}/status`, {
        status: nextStatus,
      });

      setConfirmOpen(false);
      await fetchTicket();

      setToast({
        type: "success",
        message:
          response.data?.message ||
          `Complaint ${getShortTicketId(ticket._id)} marked as ${STATUS_LABELS[nextStatus]}.`,
      });
    } catch (err) {
      setConfirmOpen(false);
      const message = getApiErrorMessage(
        err,
        "Unable to update complaint status. Please try again."
      );
      setToast({ type: "error", message });
    } finally {
      inFlightRef.current = false;
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="ttd-state surface" aria-busy="true">
        <RefreshCw size={26} className="spin-icon ttd-state-icon-brand" />
        <h3>Loading complaint details</h3>
        <p>Retrieving the latest maintenance record from CampusFix.</p>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="ttd-state surface" role="alert">
        <AlertTriangle size={30} className="ttd-state-icon-danger" />
        <h3>Unable to open complaint</h3>
        <p>{error || "The requested complaint could not be loaded."}</p>

        <div className="ttd-state-actions">
          {isValidTicketId(id) && (
            <button
              type="button"
              className="tech-btn-primary"
              onClick={fetchTicket}
            >
              <RefreshCw size={15} />
              Retry
            </button>
          )}

          <button
            type="button"
            className="tech-btn-secondary"
            onClick={() => navigate("/technician")}
          >
            <ArrowLeft size={15} />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const assignmentStatus = ticket.assignedTo
    ? STATUS_LABELS[ticket.status] || formatLabel(ticket.status)
    : "Unassigned";

  return (
    <div className="ttd-page">
      {/* Top navigation and complaint title header. */}
      <header className="ttd-header">
        <button
          type="button"
          className="ttd-back-link"
          onClick={() => navigate("/technician")}
        >
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </button>

        <div className="ttd-title-row">
          <div className="ttd-title-block">
            <span className="ttd-ticket-code">
              TICKET {getShortTicketId(ticket._id)}
            </span>
            <h1>{ticket.title}</h1>
            <p className="ttd-subtitle">
              Full complaint details, location, assignment info, and work management.
            </p>
          </div>

          <div className="ttd-badges">
            <span className={`tech-status-badge ${ticket.status}`}>
              {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
            </span>
            <span className={`tech-priority-badge ${ticket.priority || "low"}`}>
              {PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)} Priority
            </span>
          </div>
        </div>
      </header>

      {/* Main two-column layout. */}
      <div className="ttd-grid">
        {/* Left column: Complaint & Location details. */}
        <div className="ttd-main-col">
          <section className="ttd-card surface">
            <div className="ttd-card-header">
              <div>
                <h2>Complaint Information</h2>
                <p>Summary and full description submitted for this ticket</p>
              </div>
              <ClipboardCheck size={20} />
            </div>

            <p className="ttd-description">{ticket.description}</p>

            <div className="ttd-divider" />

            <div className="ttd-detail-grid">
              <DetailItem label="Ticket ID" value={getShortTicketId(ticket._id)} />
              <DetailItem label="Full Reference" value={ticket._id} />
              <DetailItem label="Category" value={formatLabel(ticket.category)} />
              <DetailItem
                label="Priority"
                value={PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)}
              />
              <DetailItem
                label="Current Status"
                value={STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
              />
              <DetailItem label="Date Reported" value={formatDateTime(ticket.createdAt)} />
              <DetailItem label="Last Updated" value={formatDateTime(ticket.updatedAt)} />
              <DetailItem
                label="Asset Type"
                value={ticket.assetType || "Not specified"}
              />
              <DetailItem
                label="Issue Type"
                value={ticket.issueType || "Not specified"}
              />
              {ticket.resolvedAt && (
                <DetailItem
                  label="Resolved Date"
                  value={formatDateTime(ticket.resolvedAt)}
                />
              )}
            </div>
          </section>

          <section className="ttd-card surface">
            <div className="ttd-card-header">
              <div>
                <h2>Location Information</h2>
                <p>Exact campus site reported for maintenance</p>
              </div>
              <MapPin size={20} />
            </div>

            <div className="ttd-detail-grid">
              <DetailItem label="Building" value={ticket.building} />
              <DetailItem label="Floor" value={ticket.floor || "Not specified"} />
              <DetailItem label="Room Number" value={ticket.room || "Not specified"} />
              <DetailItem
                label="Additional Location Details"
                value={ticket.locationDetails || "None provided"}
              />
            </div>
          </section>
        </div>

        {/* Right column: Work Management, Reporter & Assignment Info. */}
        <aside className="ttd-side-col">
          <section className="ttd-card ttd-work-card surface">
            <div className="ttd-card-header">
              <div>
                <h2>Work Management</h2>
                <p>Allowed transition: Assigned → In Progress → Resolved</p>
              </div>
              <Wrench size={20} />
            </div>

            <div className="ttd-workflow-steps" aria-label="Status workflow">
              <div
                className={`ttd-step ${
                  ["assigned", "in_progress", "resolved", "closed"].includes(ticket.status)
                    ? "done"
                    : ""
                }`}
              >
                <span className="ttd-step-dot" />
                <span>Assigned</span>
              </div>
              <div className="ttd-step-line" />
              <div
                className={`ttd-step ${
                  ["in_progress", "resolved", "closed"].includes(ticket.status)
                    ? ticket.status === "in_progress"
                      ? "current"
                      : "done"
                    : ""
                }`}
              >
                <span className="ttd-step-dot" />
                <span>In Progress</span>
              </div>
              <div className="ttd-step-line" />
              <div
                className={`ttd-step ${
                  ["resolved", "closed"].includes(ticket.status) ? "done" : ""
                }`}
              >
                <span className="ttd-step-dot" />
                <span>Resolved</span>
              </div>
            </div>

            {isCompleted ? (
              <div className="ttd-completed-box">
                <CheckCircle2 size={20} />
                <div>
                  <strong>
                    {ticket.status === "closed"
                      ? "Complaint Closed"
                      : "Complaint Resolved"}
                  </strong>
                  <span>
                    {ticket.resolvedAt
                      ? `Resolved on ${formatDateTime(ticket.resolvedAt)}`
                      : "No further technician updates are allowed."}
                  </span>
                </div>
              </div>
            ) : (
              <p className="ttd-work-hint">
                {canStart
                  ? "Start work once you begin inspecting or repairing this issue."
                  : "Mark this complaint as resolved after verifying the repair is complete."}
              </p>
            )}

            <div className="ttd-work-actions">
              {canStart && (
                <button
                  type="button"
                  className="tech-btn-start ttd-action-btn"
                  disabled={updating}
                  onClick={() => setConfirmOpen(true)}
                >
                  {updating ? (
                    <RefreshCw size={15} className="spin-icon" />
                  ) : (
                    <Play size={15} />
                  )}
                  <span>{updating ? "Updating..." : "Start Work"}</span>
                </button>
              )}

              {canResolve && (
                <button
                  type="button"
                  className="tech-btn-resolve ttd-action-btn"
                  disabled={updating}
                  onClick={() => setConfirmOpen(true)}
                >
                  {updating ? (
                    <RefreshCw size={15} className="spin-icon" />
                  ) : (
                    <Check size={16} />
                  )}
                  <span>{updating ? "Updating..." : "Mark as Resolved"}</span>
                </button>
              )}

              {isCompleted && (
                <button
                  type="button"
                  className="tech-btn-secondary ttd-action-btn"
                  disabled
                >
                  <CheckCircle2 size={15} />
                  <span>
                    {ticket.status === "closed" ? "Closed" : "Resolved"} (Locked)
                  </span>
                </button>
              )}

              <button
                type="button"
                className="tech-btn-secondary ttd-action-btn"
                onClick={() => navigate("/technician")}
              >
                <ArrowLeft size={15} />
                <span>Back to Dashboard</span>
              </button>
            </div>
          </section>

          <section className="ttd-card surface">
            <h2 className="ttd-simple-heading">Reporter Information</h2>

            <div className="ttd-person-row">
              <div className="ttd-person-icon">
                <UserRound size={18} />
              </div>
              <div>
                <span className="ttd-detail-label">Reporter Name</span>
                <strong>{ticket.reportedBy?.name || "Not available"}</strong>
                <span className="ttd-person-sub">
                  {ticket.reportedBy?.designation
                    ? formatLabel(ticket.reportedBy.designation)
                    : "Campus Reporter"}
                </span>
              </div>
            </div>
          </section>

          <section className="ttd-card surface">
            <h2 className="ttd-simple-heading">Assignment Information</h2>

            <div className="ttd-person-row">
              <div className="ttd-person-icon blue">
                <Wrench size={17} />
              </div>
              <div>
                <span className="ttd-detail-label">Assigned Technician</span>
                <strong>{ticket.assignedTo?.name || "Not assigned"}</strong>
                <span className="ttd-person-sub">
                  {ticket.assignedTo?.designation
                    ? formatLabel(ticket.assignedTo.designation)
                    : "Technician"}
                </span>
              </div>
            </div>

            <div className="ttd-timeline-row">
              <Clock3 size={16} />
              <div>
                <span className="ttd-detail-label">Assignment Status</span>
                <strong>{assignmentStatus}</strong>
              </div>
            </div>

            <div className="ttd-timeline-row">
              <CalendarDays size={16} />
              <div>
                <span className="ttd-detail-label">Reported On</span>
                <strong>{formatDateTime(ticket.createdAt)}</strong>
              </div>
            </div>

            <div className="ttd-timeline-row">
              <CalendarDays size={16} />
              <div>
                <span className="ttd-detail-label">Last Updated</span>
                <strong>{formatDateTime(ticket.updatedAt)}</strong>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Confirmation dialog for status transitions. */}
      <ConfirmDialog
        open={confirmOpen}
        title={
          canResolve
            ? "Mark complaint as resolved?"
            : "Start working on this complaint?"
        }
        description={
          canResolve
            ? "Confirm that maintenance work is finished and the issue has been resolved."
            : "This moves the complaint to In Progress and indicates you are actively handling it."
        }
        ticketId={getShortTicketId(ticket._id)}
        ticketTitle={ticket.title}
        fromStatusLabel={STATUS_LABELS[ticket.status]}
        toStatusLabel={nextStatus ? STATUS_LABELS[nextStatus] : ""}
        confirmLabel={canResolve ? "Mark as Resolved" : "Start Work"}
        confirmVariant={canResolve ? "success" : "primary"}
        loading={updating}
        onConfirm={handleConfirmStatusUpdate}
        onCancel={() => {
          if (!inFlightRef.current) setConfirmOpen(false);
        }}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default TechnicianTicketDetails;
