import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  UserCheck,
  UserPlus,
  UserRound,
  Wrench,
} from "lucide-react";

import api from "../services/api";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatDateTime,
  formatLabel,
  getApiErrorMessage,
  getShortTicketId,
  isValidTicketId,
} from "../utils/ticketFormatters.js";
import AssignTechnicianModal from "../components/admin/AssignTechnicianModal.jsx";
import Toast from "../components/technician/Toast.jsx";
import "./AdminShared.css";
import "./AdminTicketDetails.css";

function DetailItem({ label, value }) {
  return (
    <div className="atd-detail-item">
      <span className="atd-detail-label">{label}</span>
      <span className="atd-detail-value">{value || "Not provided"}</span>
    </div>
  );
}

function RiskBar({ label, value }) {
  const score = Number(value) || 0;
  return (
    <div className="atd-risk-row">
      <div className="atd-risk-row-head">
        <span>{label}</span>
        <strong>{score}</strong>
      </div>
      <div className="atd-risk-track">
        <div
          className="atd-risk-fill"
          style={{ width: `${Math.min(Math.max(score, 0), 100)}%` }}
        />
      </div>
    </div>
  );
}

function AdminTicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const fetchDetails = useCallback(async ({ silent = false } = {}) => {
    if (!isValidTicketId(id)) {
      setTicket(null);
      setError("Invalid ticket ID. Please select a valid complaint.");
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);
      setError("");

      const [ticketRes, techRes] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get("/admin/technicians"),
      ]);

      setTicket(ticketRes.data?.ticket || null);
      setTechnicians(
        Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
      );
    } catch (err) {
      setTicket(null);
      setError(
        getApiErrorMessage(err, "Unable to load complaint details. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!isValidTicketId(id)) {
        if (!active) return;
        setTicket(null);
        setError("Invalid ticket ID. Please select a valid complaint.");
        setLoading(false);
        return;
      }

      try {
        const [ticketRes, techRes] = await Promise.all([
          api.get(`/tickets/${id}`),
          api.get("/admin/technicians"),
        ]);

        if (!active) return;

        setTicket(ticketRes.data?.ticket || null);
        setTechnicians(
          Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setTicket(null);
        setError(
          getApiErrorMessage(err, "Unable to load complaint details. Please try again.")
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    init();

    return () => {
      active = false;
    };
  }, [id]);

  const handleAssigned = async (result) => {
    setAssignOpen(false);
    await fetchDetails({ silent: true });

    const techName = result?.ticket?.assignedTo?.name || "selected technician";
    setToast({
      type: "success",
      message: result?.message || `Complaint assigned to ${techName}.`,
    });
  };

  if (loading) {
    return (
      <div className="admin-loading-state surface">
        <RefreshCw size={24} className="spin-icon" />
        <span>Loading complaint details...</span>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="atd-state surface" role="alert">
        <AlertTriangle size={28} className="atd-error-icon" />
        <h3>Unable to open complaint</h3>
        <p>{error || "Complaint not found."}</p>
        <div className="atd-state-actions">
          {isValidTicketId(id) && (
            <button
              type="button"
              className="admin-btn-primary"
              onClick={() => fetchDetails()}
            >
              <RefreshCw size={15} />
              <span>Retry</span>
            </button>
          )}
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => navigate("/admin/complaints")}
          >
            <ArrowLeft size={15} />
            <span>Back to Complaints</span>
          </button>
        </div>
      </div>
    );
  }

  const isLocked = ["resolved", "closed"].includes(ticket.status);
  const riskFactors = ticket.scoreBreakdown || {};

  return (
    <div className="admin-page">
      <header className="atd-header">
        <button
          type="button"
          className="atd-back-btn"
          onClick={() => navigate("/admin/complaints")}
        >
          <ArrowLeft size={16} />
          <span>Back to All Complaints</span>
        </button>

        <div className="atd-title-row">
          <div>
            <span className="admin-eyebrow">
              TICKET {getShortTicketId(ticket._id)}
            </span>
            <h1>{ticket.title}</h1>
            <p className="atd-subtitle">
              Full complaint record, risk breakdown, and technician assignment controls.
            </p>
          </div>

          <div className="atd-badges">
            <span className={`admin-status-badge ${ticket.status}`}>
              {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
            </span>
            <span className={`admin-priority-badge ${ticket.priority || "low"}`}>
              {PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)} Priority
            </span>
          </div>
        </div>
      </header>

      <div className="atd-grid">
        <div className="atd-main">
          <section className="atd-card surface">
            <div className="atd-card-head">
              <div>
                <h2>Complaint Details</h2>
                <p>Full description and metadata submitted by the reporter</p>
              </div>
              <ClipboardCheck size={20} />
            </div>

            <p className="atd-description">{ticket.description}</p>
            <div className="atd-divider" />

            <div className="atd-detail-grid">
              <DetailItem label="Ticket ID" value={getShortTicketId(ticket._id)} />
              <DetailItem label="Full ID" value={ticket._id} />
              <DetailItem label="Category" value={formatLabel(ticket.category)} />
              <DetailItem label="Visibility" value={formatLabel(ticket.visibility)} />
              <DetailItem label="Asset Type" value={ticket.assetType || "Not specified"} />
              <DetailItem label="Issue Type" value={ticket.issueType || "Not specified"} />
              <DetailItem label="Community Votes" value={String(ticket.votesCount ?? 0)} />
              {ticket.resolvedAt && (
                <DetailItem label="Resolved On" value={formatDateTime(ticket.resolvedAt)} />
              )}
            </div>
          </section>

          <section className="atd-card surface">
            <div className="atd-card-head">
              <div>
                <h2>Location Information</h2>
                <p>Campus building and room reported for this issue</p>
              </div>
              <MapPin size={20} />
            </div>

            <div className="atd-detail-grid">
              <DetailItem label="Building" value={ticket.building} />
              <DetailItem label="Room Number" value={ticket.room || "Not specified"} />
            </div>
          </section>

          <section className="atd-card surface">
            <div className="atd-card-head">
              <div>
                <h2>Risk Assessment</h2>
                <p>Automated risk score breakdown</p>
              </div>
              <AlertTriangle size={20} />
            </div>

            <div className="atd-risk-score">
              <strong>{ticket.riskScore ?? 0}</strong>
              <span>/ 100 Risk Score</span>
            </div>

            <div className="atd-risk-bars">
              <RiskBar label="Safety" value={riskFactors.safety} />
              <RiskBar label="Votes" value={riskFactors.votes} />
              <RiskBar label="Age" value={riskFactors.age} />
              <RiskBar label="Location" value={riskFactors.location} />
              <RiskBar label="Recurrence" value={riskFactors.recurrence} />
            </div>
          </section>
        </div>

        <aside className="atd-side">
          {/* Assignment Control Panel */}
          <section className="atd-card surface">
            <div className="atd-card-head">
              <div>
                <h2>Technician Assignment</h2>
                <p>Assign or reassign verified technicians</p>
              </div>
              <Wrench size={20} />
            </div>

            <div className="atd-person">
              <div className="atd-person-icon blue">
                <UserCheck size={18} />
              </div>
              <div>
                <span className="atd-detail-label">Current Assignee</span>
                {ticket.assignedTo?.name ? (
                  <>
                    <strong>{ticket.assignedTo.name}</strong>
                    <span className="atd-person-sub">
                      {formatLabel(ticket.assignedTo.designation || "Technician")}
                    </span>
                  </>
                ) : (
                  <span className="admin-unassigned-chip">Unassigned</span>
                )}
              </div>
            </div>

            {isLocked ? (
              <p className="atd-locked-note">
                This complaint is <strong>{STATUS_LABELS[ticket.status]}</strong> and
                cannot be reassigned.
              </p>
            ) : (
              <button
                type="button"
                className="admin-btn-primary atd-full-btn"
                onClick={() => setAssignOpen(true)}
              >
                <UserPlus size={15} />
                <span>
                  {ticket.assignedTo ? "Reassign Technician" : "Assign Technician"}
                </span>
              </button>
            )}
          </section>

          <section className="atd-card surface">
            <h2 className="atd-simple-title">Reporter Information</h2>
            <div className="atd-person">
              <div className="atd-person-icon">
                <UserRound size={18} />
              </div>
              <div>
                <span className="atd-detail-label">Reported By</span>
                <strong>{ticket.reportedBy?.name || "Unknown"}</strong>
                <span className="atd-person-sub">
                  {formatLabel(ticket.reportedBy?.designation || "Reporter")}
                </span>
              </div>
            </div>
          </section>

          <section className="atd-card surface">
            <h2 className="atd-simple-title">Timeline</h2>
            <div className="atd-timeline-row">
              <CalendarDays size={16} />
              <div>
                <span className="atd-detail-label">Reported On</span>
                <strong>{formatDateTime(ticket.createdAt)}</strong>
              </div>
            </div>
            <div className="atd-timeline-row">
              <CalendarDays size={16} />
              <div>
                <span className="atd-detail-label">Last Updated</span>
                <strong>{formatDateTime(ticket.updatedAt)}</strong>
              </div>
            </div>
            {ticket.resolvedAt && (
              <div className="atd-timeline-row">
                <CalendarDays size={16} />
                <div>
                  <span className="atd-detail-label">Resolved On</span>
                  <strong>{formatDateTime(ticket.resolvedAt)}</strong>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>

      <AssignTechnicianModal
        open={assignOpen}
        ticket={ticket}
        technicians={technicians}
        onClose={() => setAssignOpen(false)}
        onAssigned={handleAssigned}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default AdminTicketDetails;
