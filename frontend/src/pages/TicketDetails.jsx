import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  MapPin,
  RefreshCw,
  UserRound,
  AlertTriangle,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext.jsx";
import {
  STATUS_LABELS,
  getApiErrorMessage,
  getShortTicketId,
  isValidTicketId,
} from "../utils/ticketFormatters.js";
import ConfirmDialog from "../components/technician/ConfirmDialog.jsx";
import Toast from "../components/technician/Toast.jsx";
import VoteButton from "../components/VoteButton.jsx";
import "./TicketDetails.css";

// Convert database values into readable labels safely.
const formatLabel = (value = "") => {
  if (typeof value !== "string" || !value.trim()) {
    return "Not provided";
  }

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

// Display dates in a consistent readable format.
const formatDate = (date) => {
  if (!date) return "Not available";

  return new Date(date).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

// Reusable information item for ticket details.
function DetailItem({ label, value }) {
  return (
    <div className="ticket-detail-item">
      <span className="ticket-detail-label">{label}</span>
      <span className="ticket-detail-value">{value || "Not provided"}</span>
    </div>
  );
}

// Display an individual risk factor.
function RiskFactor({ label, value }) {
  const score = Number(value) || 0;

  return (
    <div className="risk-factor">
      <div className="risk-factor-heading">
        <span>{label}</span>
        <strong>{score}</strong>
      </div>

      <div className="risk-factor-track">
        <div
          className="risk-factor-fill"
          style={{
            width: `${Math.min(Math.max(score, 0), 100)}%`,
          }}
        />
      </div>
    </div>
  );
}

function TicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Guard against duplicate confirm-resolution requests.
  const inFlightConfirmRef = useRef(false);

  // Fetch the selected ticket whenever its URL ID changes.
  const fetchTicket = useCallback(async ({ silent = false } = {}) => {
    if (!isValidTicketId(id)) {
      setTicket(null);
      setError("Invalid ticket ID. Please open a valid report.");
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);
      setError("");

      const response = await api.get(`/tickets/${id}`);
      const fetchedTicket = response.data?.ticket;

      if (!fetchedTicket) {
        setTicket(null);
        setError("Complaint data could not be loaded. Please try again.");
        return;
      }

      setTicket(fetchedTicket);
    } catch (err) {
      setTicket(null);
      setError(
        getApiErrorMessage(err, "Unable to load ticket details. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;

    const loadInitialTicket = async () => {
      if (!isValidTicketId(id)) {
        if (!active) return;
        setTicket(null);
        setError("Invalid ticket ID. Please open a valid report.");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(`/tickets/${id}`);
        if (!active) return;

        const fetchedTicket = response.data?.ticket;
        if (!fetchedTicket) {
          setTicket(null);
          setError("Complaint data could not be loaded. Please try again.");
          return;
        }

        setTicket(fetchedTicket);
        setError("");
      } catch (err) {
        if (!active) return;
        setTicket(null);
        setError(
          getApiErrorMessage(err, "Unable to load ticket details. Please try again.")
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialTicket();

    return () => {
      active = false;
    };
  }, [id]);

  // Confirm resolution through the existing backend endpoint.
  const handleConfirmResolution = async () => {
    if (!ticket || inFlightConfirmRef.current || ticket.status !== "resolved") {
      return;
    }

    inFlightConfirmRef.current = true;
    setConfirming(true);

    try {
      const response = await api.patch(`/tickets/${ticket._id}/confirm`);

      setConfirmOpen(false);
      await fetchTicket({ silent: true });

      setToast({
        type: "success",
        message:
          response.data?.message ||
          "Issue resolution confirmed. Ticket closed successfully.",
      });
    } catch (err) {
      setConfirmOpen(false);
      setToast({
        type: "error",
        message: getApiErrorMessage(
          err,
          "Unable to confirm resolution. Please try again."
        ),
      });
    } finally {
      inFlightConfirmRef.current = false;
      setConfirming(false);
    }
  };

  // Update vote count, risk score, priority, breakdown, and hasVoted live after voting.
  const handleVoted = ({
    votesCount,
    riskScore,
    priority,
    scoreBreakdown,
    hasVoted,
  }) => {
    setTicket((previous) => {
      if (!previous) return previous;

      return {
        ...previous,
        hasVoted: hasVoted ?? true,
        votesCount:
          typeof votesCount === "number" ? votesCount : previous.votesCount,
        riskScore:
          typeof riskScore === "number" ? riskScore : previous.riskScore,
        priority: priority || previous.priority,
        scoreBreakdown: scoreBreakdown || previous.scoreBreakdown,
      };
    });
  };

  // Show a loading state while the API request is running.
  if (loading) {
    return (
      <div className="ticket-details-state surface">
        <RefreshCw size={24} className="ticket-loading-icon" />
        <h3>Loading ticket details</h3>
        <p>Please wait while we retrieve the issue information.</p>
      </div>
    );
  }

  // Show an error state if the ticket cannot be retrieved.
  if (error) {
    return (
      <div className="ticket-details-state surface">
        <AlertTriangle size={28} className="ticket-error-icon" />
        <h3>Unable to open ticket</h3>
        <p>{error}</p>

        <div className="ticket-state-actions">
          {isValidTicketId(id) && (
            <button
              className="ticket-primary-button"
              type="button"
              onClick={() => fetchTicket()}
            >
              <RefreshCw size={16} />
              Try again
            </button>
          )}

          <button
            className="ticket-secondary-button"
            type="button"
            onClick={() => navigate("/reporter/reports")}
          >
            Back to reports
          </button>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="ticket-details-state surface" role="alert">
        <AlertTriangle size={28} className="ticket-error-icon" />
        <h3>Unable to open ticket</h3>
        <p>Complaint data could not be loaded. Please try again.</p>

        <div className="ticket-state-actions">
          {isValidTicketId(id) && (
            <button
              className="ticket-primary-button"
              type="button"
              onClick={() => fetchTicket()}
            >
              <RefreshCw size={16} />
              Try again
            </button>
          )}

          <button
            className="ticket-secondary-button"
            type="button"
            onClick={() => navigate("/reporter/reports")}
          >
            Back to reports
          </button>
        </div>
      </div>
    );
  }

  const riskFactors = ticket.scoreBreakdown || {};
  const reporterId = ticket.reportedBy?._id || ticket.reportedBy;
  const isOriginalReporter =
    Boolean(user?.id) &&
    Boolean(reporterId) &&
    String(reporterId) === String(user.id);

  // Only the original reporter can confirm a resolved complaint.
  const canConfirmResolution = isOriginalReporter && ticket.status === "resolved";
  const isResolutionConfirmed = ticket.status === "closed";

  return (
    <div className="page-container ticket-details-page">
      {/* Page heading and navigation. */}
      <div className="ticket-details-header">
        <button
          className="ticket-back-button"
          type="button"
          onClick={() => navigate("/reporter/reports")}
        >
          <ArrowLeft size={17} />
          Back to My Reports
        </button>

        <div className="ticket-heading-row">
          <div>
            <span className="ticket-reference">
              TICKET {getShortTicketId(ticket._id)}
            </span>

            <h1>{ticket.title}</h1>

            <p className="ticket-heading-description">
              Review the complete information for this reported issue.
            </p>
          </div>

          <div className="ticket-heading-badges">
            <span className={`ticket-status-badge status-${ticket.status}`}>
              {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
            </span>

            <span className={`ticket-priority-badge priority-${ticket.priority}`}>
              {formatLabel(ticket.priority)} Priority
            </span>
          </div>
        </div>
      </div>

      <div className="ticket-details-grid">
        {/* Main ticket information. */}
        <div className="ticket-details-main">
          <section className="ticket-details-card surface">
            <div className="ticket-section-heading">
              <div>
                <h2>Issue Description</h2>
                <p>Details submitted with this report</p>
              </div>
            </div>

            <p className="ticket-full-description">
              {ticket.description}
            </p>

            <div className="ticket-divider" />

            <h3 className="ticket-subheading">Issue Information</h3>

            <div className="ticket-detail-grid">
              <DetailItem
                label="Category"
                value={formatLabel(ticket.category)}
              />

              <DetailItem
                label="Asset Type"
                value={ticket.assetType}
              />

              <DetailItem
                label="Issue Type"
                value={ticket.issueType}
              />

              <DetailItem
                label="Visibility"
                value={formatLabel(ticket.visibility)}
              />
            </div>
          </section>

          {/* Location information. */}
          <section className="ticket-details-card surface">
            <div className="ticket-section-heading">
              <div>
                <h2>Location</h2>
                <p>Where the issue was reported</p>
              </div>

              <MapPin size={20} />
            </div>

            <div className="ticket-detail-grid">
              <DetailItem label="Building" value={ticket.building} />
              <DetailItem label="Room" value={ticket.room} />
            </div>
          </section>

          {/* Risk score and its contributing factors. */}
          <section className="ticket-details-card surface">
            <div className="ticket-section-heading">
              <div>
                <h2>Risk Assessment</h2>
                <p>System-generated issue risk information</p>
              </div>

              <AlertTriangle size={20} />
            </div>

            <div className="ticket-risk-score">
              <strong>{ticket.riskScore ?? 0}</strong>
              <span>/ 100 Risk Score</span>
            </div>

            <div className="ticket-risk-factors">
              <RiskFactor label="Safety" value={riskFactors.safety} />
              <RiskFactor label="Votes" value={riskFactors.votes} />
              <RiskFactor label="Age" value={riskFactors.age} />
              <RiskFactor label="Location" value={riskFactors.location} />
              <RiskFactor label="Recurrence" value={riskFactors.recurrence} />
            </div>
          </section>
        </div>

        {/* Supporting ticket information. */}
        <aside className="ticket-details-sidebar">
          {/* Resolution confirmation panel for original reporter or closed tickets. */}
          {(canConfirmResolution || isResolutionConfirmed) && (
            <section className="ticket-details-card ticket-resolution-card surface">
              <h2>Resolution</h2>

              {canConfirmResolution ? (
                <div className="ticket-resolution-pending">
                  <p>
                    The assigned technician has marked this complaint as{" "}
                    <strong>Resolved</strong>. Please confirm if the issue has
                    been fixed.
                  </p>

                  <button
                    type="button"
                    className="ticket-confirm-button"
                    disabled={confirming}
                    onClick={() => setConfirmOpen(true)}
                  >
                    {confirming ? (
                      <RefreshCw size={16} className="spin-icon" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>
                      {confirming ? "Confirming..." : "Confirm Resolution"}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="ticket-resolution-confirmed" role="status">
                  <CheckCircle2 size={20} />
                  <div>
                    <strong>Resolution Confirmed</strong>
                    <span>
                      This complaint has been confirmed and closed.
                    </span>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="ticket-details-card surface">
            <h2>People</h2>

            <div className="ticket-person">
              <div className="ticket-person-icon">
                <UserRound size={18} />
              </div>

              <div>
                <span className="ticket-detail-label">Reported By</span>
                <strong>{ticket.reportedBy?.name || "Not available"}</strong>
                <span className="ticket-person-role">
                  {ticket.reportedBy?.designation || "Reporter"}
                </span>
              </div>
            </div>

            <div className="ticket-person">
              <div className="ticket-person-icon">
                <UserRound size={18} />
              </div>

              <div>
                <span className="ticket-detail-label">Assigned Technician</span>
                <strong>{ticket.assignedTo?.name || "Not assigned"}</strong>
                <span className="ticket-person-role">
                  {ticket.assignedTo?.designation || ""}
                </span>
              </div>
            </div>
          </section>

          <section className="ticket-details-card surface">
            <h2>Ticket Activity</h2>

            <div className="ticket-timeline-item">
              <CalendarDays size={18} />

              <div>
                <span className="ticket-detail-label">Reported On</span>
                <strong>{formatDate(ticket.createdAt)}</strong>
              </div>
            </div>

            <div className="ticket-timeline-item">
              <CalendarDays size={18} />

              <div>
                <span className="ticket-detail-label">Last Updated</span>
                <strong>{formatDate(ticket.updatedAt)}</strong>
              </div>
            </div>

            {ticket.resolvedAt && (
              <div className="ticket-timeline-item">
                <CalendarDays size={18} />

                <div>
                  <span className="ticket-detail-label">Resolved On</span>
                  <strong>{formatDate(ticket.resolvedAt)}</strong>
                </div>
              </div>
            )}
          </section>

          <section className="ticket-details-card surface">
            <h2 className="ticket-votes-heading">Community Support</h2>
            <div className="ticket-votes-panel">
              <div>
                <strong>{ticket.votesCount ?? 0}</strong>
                <span>
                  {(ticket.votesCount ?? 0) === 1 ? "Community Vote" : "Community Votes"}
                </span>
              </div>

              <VoteButton
                ticketId={ticket._id}
                votesCount={ticket.votesCount ?? 0}
                hasVoted={Boolean(ticket.hasVoted)}
                isOwner={isOriginalReporter}
                isRestricted={ticket.visibility !== "community"}
                label="Support"
                onVoted={handleVoted}
                onNotify={setToast}
              />
            </div>
          </section>
        </aside>
      </div>

      {/* Confirmation dialog for closing a resolved complaint. */}
      <ConfirmDialog
        open={confirmOpen}
        title="Confirm issue resolution?"
        description="Please confirm that the technician has resolved this complaint to your satisfaction."
        ticketId={getShortTicketId(ticket._id)}
        ticketTitle={ticket.title}
        fromStatusLabel={STATUS_LABELS.resolved}
        toStatusLabel={STATUS_LABELS.closed}
        confirmLabel="Confirm Resolution"
        confirmVariant="success"
        note="Confirming marks this complaint as Closed and records your confirmation in the activity log."
        loading={confirming}
        onConfirm={handleConfirmResolution}
        onCancel={() => {
          if (!inFlightConfirmRef.current) setConfirmOpen(false);
        }}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default TicketDetails;
