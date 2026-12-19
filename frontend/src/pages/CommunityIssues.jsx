import { useEffect, useMemo, useState } from "react";
import { Search, Users, RefreshCw, AlertCircle } from "lucide-react";

import { useNavigate } from "react-router-dom";
import api from "../services/api.js";
import "./CommunityIssues.css";

// Display readable labels for ticket statuses.
const statusLabels = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

// Display readable labels for ticket categories.
const categoryLabels = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  cleanliness: "Cleanliness",
  infrastructure: "Infrastructure",
  network: "Network",
  safety: "Safety",
  other: "Other",
};

// Format a date for the ticket card.
const formatDate = (date) => {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Render all community-visible campus complaints.
function CommunityIssues() {
  // Navigate to the selected complaint details.
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch tickets visible to the logged-in reporter.
  const fetchCommunityTickets = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/tickets");

      // Show only complaints shared with the community.
      const communityTickets = (response.data.tickets || []).filter(
        (ticket) => ticket.visibility === "community"
      );

      setTickets(communityTickets);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load community issues. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Load community complaints when the page opens.
  useEffect(() => {
    fetchCommunityTickets();
  }, []);

  // Apply search and category filters.
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        ticket.title?.toLowerCase().includes(searchText) ||
        ticket.description?.toLowerCase().includes(searchText) ||
        ticket.building?.toLowerCase().includes(searchText) ||
        ticket.room?.toLowerCase().includes(searchText);

      const matchesCategory =
        category === "all" || ticket.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [tickets, search, category]);

  return (
    <div className="page-container community-page">
      {/* Page heading and refresh action. */}
      <div className="community-heading">
        <div>
          <div className="community-eyebrow">
            <Users size={15} />
            CAMPUS COMMUNITY
          </div>

          <h1>Community Issues</h1>

          <p>
            Explore campus complaints shared by students and track their progress.
          </p>
        </div>

        <button
          className="community-refresh"
          onClick={fetchCommunityTickets}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Community issue count. */}
      <div className="community-summary surface">
        <div className="community-summary-icon">
          <Users size={22} />
        </div>

        <div>
          <span>Shared campus issues</span>
          <strong>{tickets.length}</strong>
        </div>
      </div>

      {/* Search and category filters. */}
      <div className="community-filters surface">
        <div className="community-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search issues, buildings or rooms..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search community issues"
          />
        </div>

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {Object.entries(categoryLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* Display loading, error, empty or ticket states. */}
      {loading ? (
        <div className="community-state surface">
          <RefreshCw size={25} className="community-spinner" />
          <p>Loading community issues...</p>
        </div>
      ) : error ? (
        <div className="community-state surface">
          <AlertCircle size={28} />
          <h3>Unable to load issues</h3>
          <p>{error}</p>
          <button className="community-action" onClick={fetchCommunityTickets}>
            Try again
          </button>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="community-state surface">
          <Users size={30} />
          <h3>No community issues found</h3>
          <p>
            {tickets.length === 0
              ? "There are no publicly shared complaints yet."
              : "Try changing your search or category filter."}
          </p>
        </div>
      ) : (
        <div className="community-grid">
          {filteredTickets.map((ticket) => (
            <article className="community-ticket surface" key={ticket._id}>
              <div className="community-ticket-top">
                <span className="community-category">
                  {categoryLabels[ticket.category] || ticket.category}
                </span>

                <span className={`community-status status-${ticket.status}`}>
                  {statusLabels[ticket.status] || ticket.status}
                </span>
              </div>

              <h3>{ticket.title}</h3>

              <p className="community-description">
                {ticket.description}
              </p>

              <div className="community-ticket-meta">
                <span>
                  <strong>Location:</strong>{" "}
                  {ticket.building || "Not specified"}
                  {ticket.room ? `, Room ${ticket.room}` : ""}
                </span>

                <span>
                  <strong>Reported:</strong> {formatDate(ticket.createdAt)}
                </span>

                <span>
                  <strong>Reported by:</strong>{" "}
                  {ticket.reportedBy?.name || "Campus member"}
                </span>
              </div>

              <div className="community-ticket-footer">
                <span className={`community-priority priority-${ticket.priority}`}>
                  {ticket.priority || "Unassigned"} priority
                </span>

                <span className="community-ticket-id">
                  #{ticket._id.slice(-8).toUpperCase()}
                </span>

                {/* Open the complete complaint details. */}
                <button
                  type="button"
                  className="community-view-button"
                  onClick={() => navigate(`/reporter/tickets/${ticket._id}`)}
                >
                  View Details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Display the number of results after filtering. */}
      {!loading && !error && filteredTickets.length > 0 && (
        <p className="community-results">
          Showing {filteredTickets.length} of {tickets.length} community issues
        </p>
      )}
    </div>
  );
}

export default CommunityIssues;




