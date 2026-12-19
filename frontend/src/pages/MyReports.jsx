import { useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  ClipboardList,
  FilterX,
  AlertCircle,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "./MyReports.css";

// Map backend status values to readable labels.
const statusLabels = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

// Format dates consistently.
const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

// Format category names for display.
const formatCategory = (category = "other") =>
  category.charAt(0).toUpperCase() + category.slice(1);

function MyReports() {
  // Navigate to the selected ticket details page.
  const navigate = useNavigate();
  // Store reports and API request state.
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Store search and filter selections.
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  // Fetch tickets visible to the current reporter.
  const fetchTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/tickets");
      setTickets(response.data.tickets || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Load reports when the page opens.
  useEffect(() => {
    fetchTickets();
  }, []);

  // Apply search and filters without changing the original data.
  const filteredTickets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      const matchesSearch =
        ticket.title?.toLowerCase().includes(query) ||
        ticket.building?.toLowerCase().includes(query) ||
        ticket.category?.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" || ticket.status === statusFilter;

      const matchesPriority =
        priorityFilter === "all" ||
        ticket.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [tickets, search, statusFilter, priorityFilter]);

  // Reset all search and filter selections.
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setPriorityFilter("all");
  };

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "all" ||
    priorityFilter !== "all";

  return (
    <div className="my-reports-page">
      {/* Page heading and refresh action. */}
      <div className="my-reports-heading">
        <div>
          <span className="dashboard-eyebrow">REPORTER WORKSPACE</span>
          <h1>My Reports</h1>
          <p>View and track the campus issues you can access.</p>
        </div>

        <button
          className="reports-refresh"
          type="button"
          onClick={fetchTickets}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Report count summary. */}
      <div className="reports-summary">
        <div className="reports-summary-icon">
          <ClipboardList size={21} />
        </div>
        <div>
          <span>Visible Reports</span>
          <strong>{loading ? "—" : tickets.length}</strong>
        </div>
      </div>

      {/* Search and filter controls. */}
      <section className="reports-filters surface">
        <div className="reports-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search by title, building or category..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search reports"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value)}
          aria-label="Filter by priority"
        >
          <option value="all">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>

        <button
          className="clear-filters"
          type="button"
          onClick={clearFilters}
          disabled={!hasActiveFilters}
        >
          <FilterX size={16} />
          Clear
        </button>
      </section>

      {/* Display API errors and retry option. */}
      {error && (
        <div className="reports-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={fetchTickets}>
            Retry
          </button>
        </div>
      )}

      {/* Reports table and its loading and empty states. */}
      <section className="my-reports-table surface">
        <div className="my-reports-table-heading">
          <div>
            <h2>All Reports</h2>
            <p>
              {loading
                ? "Loading reports..."
                : `Showing ${filteredTickets.length} of ${tickets.length} reports`}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="my-reports-message">
            Loading your reports...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="my-reports-empty">
            <ClipboardList size={36} />
            <h3>
              {tickets.length === 0
                ? "No reports found"
                : "No matching reports"}
            </h3>
            <p>
              {tickets.length === 0
                ? "Your accessible campus issue reports will appear here."
                : "Try changing your search or filters."}
            </p>

            {hasActiveFilters && (
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="my-reports-table-wrapper">
            <table className="my-reports-data-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Reported On</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket._id}>
                    <td>
                      <button
                        className="my-report-title-button"
                        type="button"
                        onClick={() => navigate(`/reporter/tickets/${ticket._id}`)}
                      >
                        {ticket.title}
                      </button>
                      <small>Ticket ID: {ticket._id.slice(-8)}</small>
                    </td>

                    <td>{formatCategory(ticket.category)}</td>

                    <td>
                      {ticket.building}
                      {ticket.room ? `, ${ticket.room}` : ""}
                    </td>

                    <td>
                      <span
                        className={`priority-badge ${ticket.priority}`}
                      >
                        {ticket.priority}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`status-badge ${ticket.status}`}
                      >
                        {statusLabels[ticket.status] || ticket.status}
                      </span>
                    </td>

                    <td>{formatDate(ticket.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default MyReports;

