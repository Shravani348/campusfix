import { useEffect, useState } from "react";
import {
  ClipboardList,
  Clock3,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";

import api from "../services/api";
import "./ReporterDashboard.css";

// Display readable labels for ticket statuses.
const statusLabels = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

// Format dates consistently for the dashboard.
const formatDate = (date) => {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Display a friendly label for ticket categories.
const formatCategory = (category = "other") => {
  return category.charAt(0).toUpperCase() + category.slice(1);
};

function ReporterDashboard() {
  // Store tickets and request states.
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch tickets visible to the logged-in reporter.
  const fetchTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/tickets");
      setTickets(response.data.tickets || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load your reports. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Load dashboard data when the page opens.
  useEffect(() => {
    fetchTickets();
  }, []);

  // Calculate dashboard statistics from the fetched tickets.
  const totalReports = tickets.length;

  const activeReports = tickets.filter((ticket) =>
    ["open", "assigned", "in_progress"].includes(ticket.status)
  ).length;

  const resolvedReports = tickets.filter((ticket) =>
    ["resolved", "closed"].includes(ticket.status)
  ).length;

  const criticalReports = tickets.filter((ticket) =>
    ticket.priority === "critical"
  ).length;

  // Show the five most recently created reports.
  const recentTickets = [...tickets]
    .sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    )
    .slice(0, 5);

  // Dashboard summary cards.
  const stats = [
    {
      label: "Total Reports",
      value: totalReports,
      icon: ClipboardList,
      color: "blue",
    },
    {
      label: "Active Issues",
      value: activeReports,
      icon: Clock3,
      color: "orange",
    },
    {
      label: "Resolved Issues",
      value: resolvedReports,
      icon: CheckCircle2,
      color: "green",
    },
    {
      label: "Critical Priority",
      value: criticalReports,
      icon: AlertCircle,
      color: "red",
    },
  ];

  return (
    <div className="reporter-dashboard">
      {/* Dashboard heading and refresh action. */}
      <div className="dashboard-heading">
        <div>
          <span className="dashboard-eyebrow">REPORTER WORKSPACE</span>
          <h1>Overview</h1>
          <p>Track your campus reports and stay updated on their progress.</p>
        </div>

        <button
          className="dashboard-refresh"
          onClick={fetchTickets}
          disabled={loading}
          type="button"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Display API errors with a retry option. */}
      {error && (
        <div className="dashboard-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={fetchTickets}>
            Retry
          </button>
        </div>
      )}

      {/* Summary cards display live ticket statistics. */}
      <div className="dashboard-stats">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="dashboard-stat-card" key={stat.label}>
              <div className={`stat-icon ${stat.color}`}>
                <Icon size={21} />
              </div>

              <div>
                <p>{stat.label}</p>
                <h2>{loading ? "—" : stat.value}</h2>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent reports table. */}
      <section className="recent-reports surface">
        <div className="section-heading">
          <div>
            <h2>Recent Reports</h2>
            <p>Your latest campus issue reports.</p>
          </div>

          <span className="report-count">
            {loading ? "Loading..." : `${totalReports} reports`}
          </span>
        </div>

        {loading ? (
          <div className="dashboard-message">
            Loading your reports...
          </div>
        ) : recentTickets.length === 0 ? (
          <div className="dashboard-empty">
            <ClipboardList size={34} />
            <h3>No reports yet</h3>
            <p>Your submitted campus issues will appear here.</p>
          </div>
        ) : (
          <div className="reports-table-wrapper">
            <table className="reports-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Reported On</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {recentTickets.map((ticket) => (
                  <tr key={ticket._id}>
                    <td>
                      <span className="ticket-title">
                        {ticket.title}
                      </span>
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

                    <td>
                      <button
                        className="ticket-action"
                        type="button"
                        aria-label={`View ${ticket.title}`}
                        title="Ticket details coming soon"
                        disabled
                      >
                        <ArrowUpRight size={17} />
                      </button>
                    </td>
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

export default ReporterDashboard;
