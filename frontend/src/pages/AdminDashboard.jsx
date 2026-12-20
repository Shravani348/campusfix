import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Inbox,
  RefreshCw,
  ThumbsUp,
  UserCheck,
  UserPlus,
  Wrench,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext.jsx";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  formatDate,
  formatLabel,
  getApiErrorMessage,
  getShortTicketId,
} from "../utils/ticketFormatters.js";
import AssignTechnicianModal from "../components/admin/AssignTechnicianModal.jsx";
import Toast from "../components/technician/Toast.jsx";
import "./AdminShared.css";
import "./AdminDashboard.css";

// Match backend riskScoring.js thresholds (critical 75+, high 50+, medium 25+).
const getRiskTier = (score = 0) => {
  const numeric = Number(score) || 0;
  if (numeric >= 75) return "critical";
  if (numeric >= 50) return "high";
  if (numeric >= 25) return "medium";
  return "low";
};

function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingTechnicians, setLoadingTechnicians] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [assignTarget, setAssignTarget] = useState(null);

  // Fetch analytics, all complaints, and verified technicians in parallel.
  const loadDashboardData = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError("");

      const [analyticsRes, ticketsRes, techRes] = await Promise.all([
        api.get("/admin/analytics"),
        api.get("/tickets"),
        api.get("/admin/technicians"),
      ]);

      setAnalytics(analyticsRes.data?.analytics || null);
      setTickets(Array.isArray(ticketsRes.data?.tickets) ? ticketsRes.data.tickets : []);
      setTechnicians(
        Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load admin dashboard data. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const [analyticsRes, ticketsRes, techRes] = await Promise.all([
          api.get("/admin/analytics"),
          api.get("/tickets"),
          api.get("/admin/technicians"),
        ]);

        if (!active) return;

        setAnalytics(analyticsRes.data?.analytics || null);
        setTickets(Array.isArray(ticketsRes.data?.tickets) ? ticketsRes.data.tickets : []);
        setTechnicians(
          Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          getApiErrorMessage(err, "Unable to load admin dashboard data. Please try again.")
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    init();

    return () => {
      active = false;
    };
  }, []);

  // Build status counts from backend analytics (defaulting missing statuses to 0).
  const statusCounts = useMemo(() => {
    const counts = {
      open: 0,
      assigned: 0,
      in_progress: 0,
      resolved: 0,
      closed: 0,
    };

    const distribution = analytics?.statusDistribution || [];
    for (const entry of distribution) {
      if (entry?._id in counts) {
        counts[entry._id] = entry.count;
      }
    }

    return counts;
  }, [analytics]);

  const totalComplaints = analytics?.totalTickets ?? tickets.length;

  const statCards = [
    {
      label: "Total Complaints",
      value: totalComplaints,
      icon: ClipboardList,
      color: "slate",
      target: "/admin/complaints",
    },
    {
      label: "Open",
      value: statusCounts.open,
      icon: Inbox,
      color: "sky",
      target: "/admin/complaints/unassigned",
    },
    {
      label: "Assigned",
      value: statusCounts.assigned,
      icon: UserCheck,
      color: "blue",
      target: "/admin/complaints?status=assigned",
    },
    {
      label: "In Progress",
      value: statusCounts.in_progress,
      icon: Wrench,
      color: "orange",
      target: "/admin/complaints?status=in_progress",
    },
    {
      label: "Resolved",
      value: statusCounts.resolved,
      icon: CheckCircle2,
      color: "green",
      target: "/admin/complaints?status=resolved",
    },
    {
      label: "Closed",
      value: statusCounts.closed,
      icon: Archive,
      color: "grey",
      target: "/admin/complaints?status=closed",
    },
  ];

  // Show the 6 most recently submitted complaints.
  const recentComplaints = useMemo(() => {
    return [...tickets]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6);
  }, [tickets]);

  const unassignedCount = useMemo(() => {
    return tickets.filter(
      (ticket) => !ticket.assignedTo && !["resolved", "closed"].includes(ticket.status)
    ).length;
  }, [tickets]);

  const highRiskTickets = analytics?.highRiskTickets || [];

  const handleOpenAssign = async (ticket) => {
    setAssignTarget(ticket);
    if (technicians.length === 0) {
      setLoadingTechnicians(true);
      try {
        const res = await api.get("/admin/technicians");
        setTechnicians(Array.isArray(res.data?.technicians) ? res.data.technicians : []);
      } catch (err) {
        setToast({
          type: "error",
          message: getApiErrorMessage(err, "Unable to load available technicians."),
        });
      } finally {
        setLoadingTechnicians(false);
      }
    }
  };

  const handleAssigned = async (result) => {
    setAssignTarget(null);
    await loadDashboardData({ silent: true });

    const techName = result?.ticket?.assignedTo?.name || "selected technician";
    setToast({
      type: "success",
      message: result?.message || `Complaint assigned to ${techName}.`,
    });
  };

  const greetingName = user?.name ? user.name.split(" ")[0] : "Admin";

  return (
    <div className="admin-page">
      {/* Header */}
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">ADMINISTRATION</span>
          <h1>Welcome back, {greetingName}</h1>
          <p>Monitor campus complaints, track resolutions, and assign technicians.</p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => loadDashboardData()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => navigate("/admin/complaints")}
          >
            <span>Manage Complaints</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="admin-error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => loadDashboardData()}>
            Retry
          </button>
        </div>
      )}

      {/* Unassigned alert banner */}
      {!loading && unassignedCount > 0 && (
        <div className="admin-alert-bar">
          <div className="admin-alert-copy">
            <Inbox size={19} />
            <span>
              <strong>
                {unassignedCount} unassigned{" "}
                {unassignedCount === 1 ? "complaint" : "complaints"}
              </strong>{" "}
              awaiting technician assignment.
            </span>
          </div>

          <button
            type="button"
            className="admin-alert-action"
            onClick={() => navigate("/admin/complaints/unassigned")}
          >
            <span>Review Queue</span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      {/* Six live complaint statistic cards */}
      <section className="admin-stats-grid" aria-label="Complaint statistics">
        {statCards.map((card) => {
          const Icon = card.icon;

          return (
            <button
              key={card.label}
              type="button"
              className="admin-stat-card"
              onClick={() => navigate(card.target)}
            >
              <div className={`admin-stat-icon ${card.color}`}>
                <Icon size={20} />
              </div>

              <div className="admin-stat-copy">
                <span>{card.label}</span>
                <strong>{loading ? "—" : card.value}</strong>
              </div>
            </button>
          );
        })}
      </section>

      {/* Recent complaints + High-risk spotlight */}
      <div className="admin-overview-grid">
        <section className="admin-panel surface">
          <div className="admin-panel-header">
            <div>
              <h2>Recent Complaints</h2>
              <p>Latest issues submitted across campus.</p>
            </div>

            <button
              type="button"
              className="admin-link-btn"
              onClick={() => navigate("/admin/complaints")}
            >
              <span>View all</span>
              <ArrowUpRight size={15} />
            </button>
          </div>

          {loading ? (
            <div className="admin-loading-state">
              <RefreshCw size={22} className="spin-icon" />
              <span>Loading recent complaints...</span>
            </div>
          ) : recentComplaints.length === 0 ? (
            <div className="admin-empty-state">
              <div className="admin-empty-icon">
                <ClipboardList size={26} />
              </div>
              <h3>No complaints yet</h3>
              <p>Submitted campus complaints will appear here for triage and assignment.</p>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Complaint</th>
                    <th>Priority</th>
                    <th>Risk</th>
                    <th>Votes</th>
                    <th>Status</th>
                    <th>Assigned To</th>
                    <th>Reported</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentComplaints.map((ticket) => {
                    const isLocked = ["resolved", "closed"].includes(ticket.status);
                    const riskScore = Number(ticket.riskScore) || 0;
                    const riskTier = getRiskTier(riskScore);
                    const votesCount = Number(ticket.votesCount) || 0;

                    return (
                      <tr key={ticket._id}>
                        <td>
                          <div className="admin-complaint-cell">
                            <button
                              type="button"
                              className="admin-title-link"
                              onClick={() => navigate(`/admin/tickets/${ticket._id}`)}
                            >
                              {ticket.title}
                            </button>
                            <small>
                              {getShortTicketId(ticket._id)} ·{" "}
                              {ticket.building}
                              {ticket.room ? `, ${ticket.room}` : ""}
                            </small>
                          </div>
                        </td>

                        <td>
                          <span className={`admin-priority-badge ${ticket.priority || "low"}`}>
                            {PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)}
                          </span>
                        </td>

                        <td>
                          <span className={`admin-risk-pill ${riskTier}`}>
                            {riskScore}/75
                          </span>
                        </td>

                        <td className="admin-votes-cell">
                          <ThumbsUp size={13} />
                          <span>{votesCount}</span>
                        </td>

                        <td>
                          <span className={`admin-status-badge ${ticket.status}`}>
                            {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
                          </span>
                        </td>

                        <td>
                          {ticket.assignedTo?.name ? (
                            <span className="admin-assigned-chip">
                              {ticket.assignedTo.name}
                            </span>
                          ) : (
                            <span className="admin-unassigned-chip">Unassigned</span>
                          )}
                        </td>

                        <td className="admin-date-cell">{formatDate(ticket.createdAt)}</td>

                        <td>
                          <div className="admin-row-actions">
                            {!isLocked && (
                              <button
                                type="button"
                                className="admin-btn-assign admin-btn-sm"
                                onClick={() => handleOpenAssign(ticket)}
                              >
                                <UserPlus size={13} />
                                <span>{ticket.assignedTo ? "Reassign" : "Assign"}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              className="admin-icon-btn"
                              onClick={() => navigate(`/admin/tickets/${ticket._id}`)}
                              aria-label={`View ${ticket.title}`}
                              title="View details"
                            >
                              <ArrowUpRight size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* High-risk spotlight */}
        <section className="admin-panel surface">
          <div className="admin-panel-header">
            <div>
              <h2>High-Risk Issues</h2>
              <p>Top complaints ranked by risk score.</p>
            </div>
            <AlertTriangle size={18} className="admin-risk-header-icon" />
          </div>

          {loading ? (
            <div className="admin-loading-state">
              <RefreshCw size={20} className="spin-icon" />
              <span>Calculating risk...</span>
            </div>
          ) : highRiskTickets.length === 0 ? (
            <div className="admin-empty-state">
              <p>No high-risk complaints to review right now.</p>
            </div>
          ) : (
            <ul className="admin-risk-list">
              {highRiskTickets.map((item) => {
                const riskScore = Number(item.riskScore) || 0;
                const riskTier = getRiskTier(riskScore);
                const votesCount = Number(item.votesCount) || 0;

                return (
                  <li key={item._id}>
                    <button
                      type="button"
                      className="admin-risk-item"
                      onClick={() => navigate(`/admin/tickets/${item._id}`)}
                    >
                      <div className="admin-risk-item-top">
                        <strong>{item.title}</strong>
                        <span className={`admin-risk-pill ${riskTier}`}>
                          {riskScore}/75
                        </span>
                      </div>
                      <div className="admin-risk-item-meta">
                        <span>
                          {item.building}
                          {item.room ? `, ${item.room}` : ""}
                        </span>
                        <span className="admin-risk-votes">
                          <ThumbsUp size={12} />
                          {votesCount}
                        </span>
                      </div>
                      <div className="admin-risk-item-meta">
                        <span className={`admin-priority-badge ${item.priority || "low"}`}>
                          {PRIORITY_LABELS[item.priority] || formatLabel(item.priority)}
                        </span>
                        <span className={`admin-status-badge ${item.status}`}>
                          {STATUS_LABELS[item.status] || formatLabel(item.status)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Assign technician modal */}
      <AssignTechnicianModal
        open={Boolean(assignTarget)}
        ticket={assignTarget}
        technicians={technicians}
        loadingTechnicians={loadingTechnicians}
        onClose={() => setAssignTarget(null)}
        onAssigned={handleAssigned}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default AdminDashboard;
