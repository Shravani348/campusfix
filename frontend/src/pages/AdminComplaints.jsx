import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  FilterX,
  MapPin,
  RefreshCw,
  Search,
  Tag,
  ThumbsUp,
  UserCheck,
  UserPlus,
  UserRound,
} from "lucide-react";

import api from "../services/api";
import {
  ADMIN_STATUS_OPTIONS,
  CATEGORY_OPTIONS,
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  STATUS_LABELS,
  formatDate,
  formatLabel,
  getApiErrorMessage,
  getShortTicketId,
} from "../utils/ticketFormatters.js";
import AssignTechnicianModal from "../components/admin/AssignTechnicianModal.jsx";
import Toast from "../components/technician/Toast.jsx";
import "./AdminShared.css";
import "./AdminComplaints.css";

// Match backend riskScoring.js thresholds (max score 75).
const getRiskTier = (score = 0) => {
  const numeric = Number(score) || 0;
  if (numeric >= 75) return "critical";
  if (numeric >= 50) return "high";
  if (numeric >= 25) return "medium";
  return "low";
};

function AdminComplaints({ view = "all" }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isUnassignedView = view === "unassigned";

  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [assignTarget, setAssignTarget] = useState(null);

  // Initialize status filter safely from URL query param when on All Complaints.
  const initialStatus = searchParams.get("status");
  const validStatusValues = ADMIN_STATUS_OPTIONS.map((opt) => opt.value);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    !isUnassignedView && validStatusValues.includes(initialStatus)
      ? initialStatus
      : "all"
  );
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [assignmentFilter, setAssignmentFilter] = useState(
    isUnassignedView ? "unassigned" : "all"
  );
  const [sortBy, setSortBy] = useState("risk_desc");

  // Effective assignment/status filters respecting the active sidebar view.
  const activeAssignmentFilter = isUnassignedView ? "unassigned" : assignmentFilter;
  const activeStatusFilter = isUnassignedView ? "all" : statusFilter;

  const fetchData = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError("");

      const [ticketsRes, techRes] = await Promise.all([
        api.get("/tickets"),
        api.get("/admin/technicians"),
      ]);

      setTickets(Array.isArray(ticketsRes.data?.tickets) ? ticketsRes.data.tickets : []);
      setTechnicians(
        Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load complaints. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const [ticketsRes, techRes] = await Promise.all([
          api.get("/tickets"),
          api.get("/admin/technicians"),
        ]);

        if (!active) return;

        setTickets(Array.isArray(ticketsRes.data?.tickets) ? ticketsRes.data.tickets : []);
        setTechnicians(
          Array.isArray(techRes.data?.technicians) ? techRes.data.technicians : []
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          getApiErrorMessage(err, "Unable to load complaints. Please try again.")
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

  // Base set of tickets for the active view.
  const baseTickets = useMemo(() => {
    if (isUnassignedView) {
      return tickets.filter(
        (ticket) => !ticket.assignedTo && !["resolved", "closed"].includes(ticket.status)
      );
    }
    return tickets;
  }, [tickets, isUnassignedView]);

  // Apply search, dropdown filters, and sorting (defaulting to Highest Risk).
  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    const matched = baseTickets.filter((ticket) => {
      const fullId = String(ticket._id || "").toLowerCase();
      const shortId = getShortTicketId(ticket._id).toLowerCase();
      const locationText = `${ticket.building || ""} ${ticket.room || ""}`.toLowerCase();
      const titleText = String(ticket.title || "").toLowerCase();

      const matchesSearch =
        !query ||
        titleText.includes(query) ||
        fullId.includes(query) ||
        shortId.includes(query) ||
        locationText.includes(query);

      const matchesStatus =
        activeStatusFilter === "all" || ticket.status === activeStatusFilter;

      const matchesPriority =
        priorityFilter === "all" || ticket.priority === priorityFilter;

      const matchesCategory =
        categoryFilter === "all" || ticket.category === categoryFilter;

      const isAssigned = Boolean(ticket.assignedTo);
      const matchesAssignment =
        activeAssignmentFilter === "all" ||
        (activeAssignmentFilter === "assigned" && isAssigned) ||
        (activeAssignmentFilter === "unassigned" && !isAssigned);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory &&
        matchesAssignment
      );
    });

    return [...matched].sort((a, b) => {
      if (sortBy === "newest") {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sortBy === "oldest") {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === "votes_desc") {
        return (
          (Number(b.votesCount) || 0) - (Number(a.votesCount) || 0) ||
          (Number(b.riskScore) || 0) - (Number(a.riskScore) || 0)
        );
      }
      // Default: Highest Risk first, breaking ties by newest.
      return (
        (Number(b.riskScore) || 0) - (Number(a.riskScore) || 0) ||
        new Date(b.createdAt) - new Date(a.createdAt)
      );
    });
  }, [
    baseTickets,
    search,
    activeStatusFilter,
    priorityFilter,
    categoryFilter,
    activeAssignmentFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    search.trim() !== "" ||
    (!isUnassignedView && statusFilter !== "all") ||
    priorityFilter !== "all" ||
    categoryFilter !== "all" ||
    (!isUnassignedView && assignmentFilter !== "all");

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setAssignmentFilter(isUnassignedView ? "unassigned" : "all");
  };

  const handleAssigned = async (result) => {
    setAssignTarget(null);
    await fetchData({ silent: true });

    const techName = result?.ticket?.assignedTo?.name || "selected technician";
    setToast({
      type: "success",
      message: result?.message || `Complaint assigned to ${techName}.`,
    });
  };

  const unassignedTotal = tickets.filter(
    (ticket) => !ticket.assignedTo && !["resolved", "closed"].includes(ticket.status)
  ).length;

  return (
    <div className="admin-page">
      {/* Header */}
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">COMPLAINT MANAGEMENT</span>
          <h1>{isUnassignedView ? "Unassigned Queue" : "All Complaints"}</h1>
          <p>
            {isUnassignedView
              ? "Review open complaints that still need a technician assigned."
              : "Search, filter, inspect, and assign campus complaints to technicians."}
          </p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => fetchData()}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Error banner */}
      {error && (
        <div className="admin-error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => fetchData()}>
            Retry
          </button>
        </div>
      )}

      {/* Main complaints card */}
      <section className="admin-complaints-panel surface">
        <div className="admin-panel-header">
          <div>
            <h2>
              {isUnassignedView ? "Awaiting Assignment" : "Campus Complaints"}
            </h2>
            <p>
              {loading
                ? "Loading complaints..."
                : `${filteredTickets.length} of ${baseTickets.length} shown`}
              {!isUnassignedView && !loading && unassignedTotal > 0
                ? ` · ${unassignedTotal} unassigned`
                : ""}
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="admin-filters-bar">
          <div className="admin-search-box">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by complaint title, ticket ID, or location..."
              aria-label="Search complaints"
            />
          </div>

          <div className="admin-filter-controls">
            {!isUnassignedView && (
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                {ADMIN_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}

            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              aria-label="Filter by priority"
            >
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter by category"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {!isUnassignedView && (
              <select
                value={assignmentFilter}
                onChange={(event) => setAssignmentFilter(event.target.value)}
                aria-label="Filter by assignment"
              >
                <option value="all">All Assignments</option>
                <option value="unassigned">Unassigned Only</option>
                <option value="assigned">Assigned Only</option>
              </select>
            )}

            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort complaints"
            >
              <option value="risk_desc">Sort: Highest Risk</option>
              <option value="votes_desc">Sort: Most Voted</option>
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
            </select>

            <button
              type="button"
              className="admin-btn-secondary"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              <FilterX size={15} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Complaints Grid */}
        <div className="admin-complaints-body">
          {loading ? (
            <div className="admin-loading-state">
              <RefreshCw size={22} className="spin-icon" />
              <span>Loading campus complaints...</span>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="admin-empty-state">
              <div className="admin-empty-icon">
                {hasActiveFilters ? <Search size={25} /> : <ClipboardList size={26} />}
              </div>
              <h3>
                {hasActiveFilters
                  ? "No matching complaints"
                  : isUnassignedView
                    ? "All complaints are assigned"
                    : "No complaints found"}
              </h3>
              <p>
                {hasActiveFilters
                  ? "Try clearing or adjusting your search and filter selections."
                  : isUnassignedView
                    ? "Every active campus complaint currently has a technician assigned."
                    : "Submitted campus complaints will appear here."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={clearFilters}
                >
                  <FilterX size={15} />
                  <span>Clear filters</span>
                </button>
              )}
            </div>
          ) : (
            <div className="admin-cards-grid">
              {filteredTickets.map((ticket) => {
                const isLocked = ["resolved", "closed"].includes(ticket.status);
                const location = [ticket.building, ticket.room]
                  .filter(Boolean)
                  .join(", ");
                const riskScore = Number(ticket.riskScore) || 0;
                const riskTier = getRiskTier(riskScore);
                const breakdown = ticket.scoreBreakdown || {};
                const safetyScore = Math.max(0, Number(breakdown.safety) || 0);
                const votesScore = Math.max(0, Number(breakdown.votes) || 0);
                const ageScore = Math.max(0, Number(breakdown.age) || 0);
                const votesCount = Number(ticket.votesCount) || 0;

                return (
                  <article className="admin-ticket-card" key={ticket._id}>
                    <div className="admin-card-top">
                      <div className="admin-card-badges">
                        <span className="admin-ticket-id">
                          {getShortTicketId(ticket._id)}
                        </span>
                        <span className={`admin-priority-badge ${ticket.priority || "low"}`}>
                          {PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)}
                        </span>
                        <span
                          className={`admin-risk-pill ${riskTier}`}
                          title="Risk score (max 75)"
                        >
                          Risk {riskScore}/75
                        </span>
                      </div>

                      <span className={`admin-status-badge ${ticket.status}`}>
                        {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
                      </span>
                    </div>

                    <h3 className="admin-card-title">{ticket.title}</h3>
                    <p className="admin-card-description">{ticket.description}</p>

                    <div className="admin-risk-breakdown-summary">
                      <span>Safety {safetyScore}/40</span>
                      <span>·</span>
                      <span>Votes {votesScore}/25</span>
                      <span>·</span>
                      <span>Age {ageScore}/10</span>
                      <span className="admin-votes-chip">
                        <ThumbsUp size={12} />
                        {votesCount}
                      </span>
                    </div>

                    <div className="admin-card-meta">
                      <div className="admin-meta-item">
                        <Tag size={14} />
                        <span>{formatLabel(ticket.category)}</span>
                      </div>
                      <div className="admin-meta-item">
                        <MapPin size={14} />
                        <span>{location || "Location not specified"}</span>
                      </div>
                      <div className="admin-meta-item">
                        <CalendarDays size={14} />
                        <span>{formatDate(ticket.createdAt)}</span>
                      </div>
                      <div className="admin-meta-item">
                        <UserRound size={14} />
                        <span>{ticket.reportedBy?.name || "Unknown reporter"}</span>
                      </div>
                    </div>

                    <div className="admin-card-assignee">
                      {ticket.assignedTo?.name ? (
                        <span className="admin-assigned-chip">
                          <UserCheck size={13} />
                          Assigned to {ticket.assignedTo.name}
                        </span>
                      ) : (
                        <span className="admin-unassigned-chip">
                          Unassigned — Needs technician
                        </span>
                      )}
                    </div>

                    <div className="admin-card-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary admin-btn-sm"
                        onClick={() => navigate(`/admin/tickets/${ticket._id}`)}
                      >
                        <span>View Details</span>
                        <ArrowUpRight size={14} />
                      </button>

                      {!isLocked ? (
                        <button
                          type="button"
                          className="admin-btn-assign"
                          onClick={() => setAssignTarget(ticket)}
                        >
                          <UserPlus size={14} />
                          <span>
                            {ticket.assignedTo ? "Reassign" : "Assign Technician"}
                          </span>
                        </button>
                      ) : (
                        <span className="admin-locked-label">
                          {STATUS_LABELS[ticket.status]} (Assignment locked)
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <AssignTechnicianModal
        open={Boolean(assignTarget)}
        ticket={assignTarget}
        technicians={technicians}
        onClose={() => setAssignTarget(null)}
        onAssigned={handleAssigned}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default AdminComplaints;
