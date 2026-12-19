import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FilterX,
  MapPin,
  Play,
  RefreshCw,
  Search,
  Tag,
  UserRound,
  Wrench,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext.jsx";
import { formatRoleLabel } from "../utils/auth.js";
import {
  CATEGORY_OPTIONS,
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  formatDate,
  formatLabel,
  getApiErrorMessage,
  getNextTechnicianStatus,
  getShortTicketId,
} from "../utils/ticketFormatters.js";
import ConfirmDialog from "../components/technician/ConfirmDialog.jsx";
import Toast from "../components/technician/Toast.jsx";
import "./TechnicianDashboard.css";

// Metadata for each technician sidebar view.
const VIEW_CONFIG = {
  overview: {
    eyebrow: "TECHNICIAN WORKSPACE",
    description: "Manage assigned campus complaints and resolve maintenance issues.",
    sectionTitle: "Assigned Complaints",
    sectionSubtitle: "All maintenance issues assigned to your account.",
    emptyTitle: "No assigned complaints",
    emptyDescription: "New complaints assigned to you by an administrator will appear here.",
  },
  assigned: {
    eyebrow: "TECHNICIAN WORKSPACE",
    title: "Assigned Complaints",
    description: "Review pending maintenance issues waiting for you to start work.",
    sectionTitle: "Pending Work Queue",
    sectionSubtitle: "Complaints assigned to you that have not yet started.",
    emptyTitle: "No pending complaints",
    emptyDescription: "You are all caught up. Newly assigned complaints will appear here.",
  },
  in_progress: {
    eyebrow: "TECHNICIAN WORKSPACE",
    title: "In Progress",
    description: "Track active maintenance work and mark completed repairs as resolved.",
    sectionTitle: "Active Work Orders",
    sectionSubtitle: "Complaints you are currently working on.",
    emptyTitle: "No complaints in progress",
    emptyDescription: "Start work on an assigned complaint to move it into this queue.",
  },
  resolved: {
    eyebrow: "TECHNICIAN WORKSPACE",
    title: "Resolved Complaints",
    description: "View completed repairs and complaints confirmed as closed.",
    sectionTitle: "Completed Work",
    sectionSubtitle: "Complaints you have resolved or that have been closed.",
    emptyTitle: "No resolved complaints yet",
    emptyDescription: "Complaints you mark as resolved will appear in your completed history.",
  },
};

// Skeleton cards displayed while assigned complaints load.
function TechnicianSkeletonGrid() {
  return (
    <div className="tech-ticket-grid" aria-busy="true" aria-label="Loading complaints">
      {[1, 2, 3, 4].map((item) => (
        <div className="tech-ticket-card tech-skeleton-card" key={item}>
          <div className="tech-skeleton-row">
            <span className="tech-skeleton tech-skeleton-id" />
            <span className="tech-skeleton tech-skeleton-pill" />
          </div>
          <span className="tech-skeleton tech-skeleton-title" />
          <span className="tech-skeleton tech-skeleton-line" />
          <span className="tech-skeleton tech-skeleton-line short" />
          <div className="tech-skeleton-meta">
            <span className="tech-skeleton tech-skeleton-chip" />
            <span className="tech-skeleton tech-skeleton-chip" />
          </div>
          <div className="tech-skeleton-actions">
            <span className="tech-skeleton tech-skeleton-btn" />
            <span className="tech-skeleton tech-skeleton-btn" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TechnicianDashboard({ view = "overview" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const viewConfig = VIEW_CONFIG[view] || VIEW_CONFIG.overview;

  // Store assigned tickets and request states.
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  // Guard status updates against duplicate submissions.
  const [updatingId, setUpdatingId] = useState("");
  const inFlightUpdateRef = useRef(false);

  // Store pending confirmation dialog state.
  const [confirmTarget, setConfirmTarget] = useState(null);

  // Store search and filter selections.
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Track the view associated with the current statusFilter to avoid cascading setState in effects.
  const activeStatusFilter = view === "overview" ? statusFilter : "all";

  // Fetch complaints assigned to the logged-in technician from MongoDB.
  const fetchTickets = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) {
        setLoading(true);
      }
      setError("");

      const response = await api.get("/tickets");
      const fetched = Array.isArray(response.data?.tickets)
        ? response.data.tickets
        : [];
      setTickets(fetched);
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load assigned complaints. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitialTickets = async () => {
      try {
        const response = await api.get("/tickets");
        if (!active) return;

        const fetched = Array.isArray(response.data?.tickets)
          ? response.data.tickets
          : [];
        setTickets(fetched);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          getApiErrorMessage(err, "Unable to load assigned complaints. Please try again.")
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialTickets();

    return () => {
      active = false;
    };
  }, []);

  // Calculate live statistics directly from backend tickets.
  const stats = useMemo(() => {
    const total = tickets.length;
    const pending = tickets.filter((ticket) => ticket.status === "assigned").length;
    const inProgress = tickets.filter((ticket) => ticket.status === "in_progress").length;
    const resolved = tickets.filter((ticket) =>
      ["resolved", "closed"].includes(ticket.status)
    ).length;

    return [
      {
        label: "Total Assigned Complaints",
        shortLabel: "Total Assigned",
        value: total,
        icon: ClipboardList,
        color: "blue",
        targetPath: "/technician",
      },
      {
        label: "Pending Work",
        shortLabel: "Pending Work",
        value: pending,
        icon: Clock3,
        color: "indigo",
        targetPath: "/technician/assigned",
      },
      {
        label: "In Progress",
        shortLabel: "In Progress",
        value: inProgress,
        icon: Wrench,
        color: "orange",
        targetPath: "/technician/in-progress",
      },
      {
        label: "Resolved Complaints",
        shortLabel: "Resolved",
        value: resolved,
        icon: CheckCircle2,
        color: "green",
        targetPath: "/technician/resolved",
      },
    ];
  }, [tickets]);

  // Filter tickets first by the active sidebar view.
  const viewTickets = useMemo(() => {
    if (view === "assigned") {
      return tickets.filter((ticket) => ticket.status === "assigned");
    }
    if (view === "in_progress") {
      return tickets.filter((ticket) => ticket.status === "in_progress");
    }
    if (view === "resolved") {
      return tickets.filter((ticket) => ["resolved", "closed"].includes(ticket.status));
    }
    return tickets;
  }, [tickets, view]);

  // Apply search, status, priority, and category filters safely.
  const filteredTickets = useMemo(() => {
    const query = typeof search === "string" ? search.trim().toLowerCase() : "";
    const validStatuses = STATUS_OPTIONS.map((option) => option.value);
    const validPriorities = PRIORITY_OPTIONS.map((option) => option.value);
    const validCategories = CATEGORY_OPTIONS.map((option) => option.value);

    const safeStatus = validStatuses.includes(activeStatusFilter)
      ? activeStatusFilter
      : "all";
    const safePriority = validPriorities.includes(priorityFilter) ? priorityFilter : "all";
    const safeCategory = validCategories.includes(categoryFilter) ? categoryFilter : "all";

    return viewTickets.filter((ticket) => {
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
        view !== "overview" ||
        safeStatus === "all" ||
        ticket.status === safeStatus;

      const matchesPriority =
        safePriority === "all" || ticket.priority === safePriority;

      const matchesCategory =
        safeCategory === "all" || ticket.category === safeCategory;

      return matchesSearch && matchesStatus && matchesPriority && matchesCategory;
    });
  }, [viewTickets, search, activeStatusFilter, priorityFilter, categoryFilter, view]);

  const hasActiveFilters =
    search.trim() !== "" ||
    (view === "overview" && activeStatusFilter !== "all") ||
    priorityFilter !== "all" ||
    categoryFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
  };

  // Open the confirmation modal for a valid status transition.
  const requestStatusUpdate = (ticket) => {
    if (inFlightUpdateRef.current || updatingId) return;

    const nextStatus = getNextTechnicianStatus(ticket.status);
    if (!nextStatus) return;

    setConfirmTarget({ ticket, nextStatus });
  };

  // Execute the confirmed status transition through the backend API.
  const confirmStatusUpdate = async () => {
    if (!confirmTarget || inFlightUpdateRef.current) return;

    const { ticket, nextStatus } = confirmTarget;
    inFlightUpdateRef.current = true;
    setUpdatingId(ticket._id);
    setError("");

    try {
      const response = await api.patch(`/tickets/${ticket._id}/status`, {
        status: nextStatus,
      });

      setConfirmTarget(null);
      await fetchTickets({ silent: true });

      setToast({
        type: "success",
        message:
          response.data?.message ||
          `Complaint ${getShortTicketId(ticket._id)} marked as ${STATUS_LABELS[nextStatus]}.`,
      });
    } catch (err) {
      const message = getApiErrorMessage(
        err,
        "Unable to update complaint status. Please try again."
      );
      setConfirmTarget(null);
      setError(message);
      setToast({ type: "error", message });
    } finally {
      inFlightUpdateRef.current = false;
      setUpdatingId("");
    }
  };

  const greetingName = user?.name ? user.name.split(" ")[0] : "Technician";
  const pageTitle = view === "overview" ? `Welcome back, ${greetingName}` : viewConfig.title;

  return (
    <div className="technician-dashboard">
      {/* Workspace header with technician profile and refresh action. */}
      <header className="tech-header">
        <div className="tech-header-copy">
          <span className="tech-eyebrow">{viewConfig.eyebrow}</span>
          <h1>{pageTitle}</h1>
          <p>{viewConfig.description}</p>
        </div>

        <div className="tech-header-actions">
          <div className="tech-profile-pill">
            <div className="tech-profile-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "T"}
            </div>
            <div className="tech-profile-meta">
              <strong>{user?.name || "Technician"}</strong>
              <span>{formatRoleLabel(user?.role)}</span>
            </div>
          </div>

          <button
            type="button"
            className="tech-refresh-btn"
            onClick={() => fetchTickets()}
            disabled={loading || Boolean(updatingId)}
          >
            <RefreshCw size={16} className={loading ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* API failure banner with retry option. */}
      {error && (
        <div className="tech-error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchTickets()}
            disabled={loading}
          >
            Retry
          </button>
        </div>
      )}

      {/* Four live statistic cards. */}
      <section className="tech-stats-grid" aria-label="Complaint statistics">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <button
              key={stat.label}
              type="button"
              className="tech-stat-card"
              onClick={() => navigate(stat.targetPath)}
            >
              <div className={`tech-stat-icon ${stat.color}`}>
                <Icon size={21} />
              </div>

              <div className="tech-stat-content">
                <span className="tech-stat-label">{stat.label}</span>
                <strong className="tech-stat-value">
                  {loading ? "—" : stat.value}
                </strong>
              </div>
            </button>
          );
        })}
      </section>

      {/* Assigned complaints workspace panel. */}
      <section className="tech-complaints-section surface">
        <div className="tech-section-header">
          <div>
            <h2>{viewConfig.sectionTitle}</h2>
            <p>{viewConfig.sectionSubtitle}</p>
          </div>

          <span className="tech-count-badge">
            {loading
              ? "Loading..."
              : `${filteredTickets.length} of ${viewTickets.length} shown`}
          </span>
        </div>

        {/* Search and multi-criteria filter controls. */}
        <div className="tech-filters-bar">
          <div className="tech-search-field">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by title, ticket ID, or location..."
              aria-label="Search assigned complaints"
            />
          </div>

          <div className="tech-filter-selects">
            {view === "overview" && (
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter complaints by status"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}

            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              aria-label="Filter complaints by priority"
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
              aria-label="Filter complaints by category"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="tech-clear-btn"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              <FilterX size={15} />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Loading, empty, or complaint cards list. */}
        <div className="tech-complaints-body">
          {loading ? (
            <TechnicianSkeletonGrid />
          ) : error && tickets.length === 0 ? (
            <div className="tech-empty-state">
              <div className="tech-empty-icon danger">
                <AlertCircle size={28} />
              </div>
              <h3>Could not load complaints</h3>
              <p>{error}</p>
              <button
                type="button"
                className="tech-btn-primary"
                onClick={() => fetchTickets()}
              >
                <RefreshCw size={15} />
                Retry
              </button>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="tech-empty-state">
              <div className="tech-empty-icon">
                {hasActiveFilters ? <Search size={26} /> : <ClipboardList size={26} />}
              </div>
              <h3>
                {hasActiveFilters
                  ? "No matching complaints"
                  : viewConfig.emptyTitle}
              </h3>
              <p>
                {hasActiveFilters
                  ? "No complaints match your current search or filter criteria."
                  : viewConfig.emptyDescription}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="tech-btn-secondary"
                  onClick={clearFilters}
                >
                  <FilterX size={15} />
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="tech-ticket-grid">
              {filteredTickets.map((ticket) => {
                const canStart = ticket.status === "assigned";
                const canResolve = ticket.status === "in_progress";
                const isUpdating = updatingId === ticket._id;
                const location = [ticket.building, ticket.room]
                  .filter(Boolean)
                  .join(", ");

                return (
                  <article className="tech-ticket-card" key={ticket._id}>
                    <div className="tech-ticket-top">
                      <div className="tech-ticket-badges">
                        <span className="tech-ticket-id">
                          {getShortTicketId(ticket._id)}
                        </span>
                        <span className={`tech-priority-badge ${ticket.priority || "low"}`}>
                          {PRIORITY_LABELS[ticket.priority] || formatLabel(ticket.priority)}
                        </span>
                      </div>

                      <span className={`tech-status-badge ${ticket.status || "assigned"}`}>
                        {STATUS_LABELS[ticket.status] || formatLabel(ticket.status)}
                      </span>
                    </div>

                    <h3 className="tech-ticket-title">{ticket.title}</h3>

                    <p className="tech-ticket-description">
                      {ticket.description}
                    </p>

                    <div className="tech-ticket-meta">
                      <div className="tech-meta-item">
                        <Tag size={14} />
                        <span>{formatLabel(ticket.category)}</span>
                      </div>

                      <div className="tech-meta-item">
                        <MapPin size={14} />
                        <span>{location || "Location not specified"}</span>
                      </div>

                      <div className="tech-meta-item">
                        <CalendarDays size={14} />
                        <span>Reported {formatDate(ticket.createdAt)}</span>
                      </div>

                      {ticket.reportedBy?.name && (
                        <div className="tech-meta-item">
                          <UserRound size={14} />
                          <span>
                            {ticket.reportedBy.name}
                            {ticket.reportedBy.designation
                              ? ` · ${formatLabel(ticket.reportedBy.designation)}`
                              : ""}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="tech-ticket-actions">
                      <button
                        type="button"
                        className="tech-btn-secondary"
                        onClick={() => navigate(`/technician/tickets/${ticket._id}`)}
                      >
                        <span>View Details</span>
                        <ArrowUpRight size={15} />
                      </button>

                      {canStart && (
                        <button
                          type="button"
                          className="tech-btn-start"
                          disabled={isUpdating || Boolean(updatingId)}
                          onClick={() => requestStatusUpdate(ticket)}
                        >
                          {isUpdating ? (
                            <RefreshCw size={15} className="spin-icon" />
                          ) : (
                            <Play size={14} />
                          )}
                          <span>{isUpdating ? "Updating..." : "Start Work"}</span>
                        </button>
                      )}

                      {canResolve && (
                        <button
                          type="button"
                          className="tech-btn-resolve"
                          disabled={isUpdating || Boolean(updatingId)}
                          onClick={() => requestStatusUpdate(ticket)}
                        >
                          {isUpdating ? (
                            <RefreshCw size={15} className="spin-icon" />
                          ) : (
                            <Check size={15} />
                          )}
                          <span>{isUpdating ? "Updating..." : "Mark as Resolved"}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Confirmation dialog for Start Work / Mark as Resolved. */}
      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.nextStatus === "resolved"
            ? "Mark complaint as resolved?"
            : "Start working on this complaint?"
        }
        description={
          confirmTarget?.nextStatus === "resolved"
            ? "Confirm that maintenance work is finished and the issue has been resolved."
            : "This moves the complaint to In Progress and indicates you are actively handling it."
        }
        ticketId={confirmTarget ? getShortTicketId(confirmTarget.ticket._id) : ""}
        ticketTitle={confirmTarget?.ticket?.title || ""}
        fromStatusLabel={
          confirmTarget ? STATUS_LABELS[confirmTarget.ticket.status] : ""
        }
        toStatusLabel={
          confirmTarget ? STATUS_LABELS[confirmTarget.nextStatus] : ""
        }
        confirmLabel={
          confirmTarget?.nextStatus === "resolved"
            ? "Mark as Resolved"
            : "Start Work"
        }
        confirmVariant={
          confirmTarget?.nextStatus === "resolved" ? "success" : "primary"
        }
        loading={Boolean(updatingId)}
        onConfirm={confirmStatusUpdate}
        onCancel={() => {
          if (!inFlightUpdateRef.current) setConfirmTarget(null);
        }}
      />

      {/* Toast notification for update feedback. */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default TechnicianDashboard;
