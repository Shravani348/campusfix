import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FilePlus2,
  Loader2,
  Search,
  Send,
  ThumbsUp,
} from "lucide-react";

import api from "../services/api";
import {
  STATUS_LABELS,
  formatLabel,
  getApiErrorMessage,
  getShortTicketId,
} from "../utils/ticketFormatters.js";
import Toast from "../components/technician/Toast.jsx";
import "./CreateTicket.css";

// Keep category values consistent with the backend Ticket model.
const categories = [
  "electrical",
  "plumbing",
  "cleanliness",
  "infrastructure",
  "network",
  "safety",
  "other",
];

// Available ticket visibility options.
const visibilityOptions = ["community", "restricted"];

// Reusable initial form values.
const initialForm = {
  title: "",
  description: "",
  category: "",
  building: "",
  room: "",
  assetType: "",
  issueType: "",
  visibility: "community",
};

// Format backend similarity (0–1) safely as a percentage.
function formatSimilarity(similarity) {
  if (typeof similarity !== "number" || Number.isNaN(similarity)) {
    return null;
  }
  const clamped = Math.min(Math.max(similarity, 0), 1);
  return `${Math.round(clamped * 100)}% match`;
}

// Reusable matched-ticket card list for both pre-submit check and 409 conflict.
// Keep voting inline and simple so VoteButton can be swapped in during Section A.
function DuplicateMatchesList({
  matches,
  votingId,
  votedIds,
  onVote,
}) {
  return (
    <div className="duplicate-matches-list">
      {matches.map((ticket) => {
        const ticketId = ticket._id;
        const similarityText = formatSimilarity(ticket.similarity);
        const statusKey = ticket.status || "open";
        const isVoting = votingId === ticketId;
        const hasVoted = Boolean(votedIds[ticketId]);
        const votesCount = Number(ticket.votesCount) || 0;

        return (
          <article className="duplicate-ticket" key={ticketId}>
            <div className="duplicate-ticket-top">
              <div className="duplicate-ticket-badges">
                <span className="duplicate-ticket-id">
                  {getShortTicketId(ticketId)}
                </span>
                {similarityText && (
                  <span className="duplicate-similarity">{similarityText}</span>
                )}
              </div>

              <span className={`duplicate-status-badge status-${statusKey}`}>
                {STATUS_LABELS[statusKey] || formatLabel(statusKey)}
              </span>
            </div>

            <strong className="duplicate-ticket-title">
              {ticket.title || "Similar campus issue"}
            </strong>

            <span className="duplicate-ticket-location">
              {ticket.building || "Location unavailable"}
              {ticket.room ? ` · Room ${ticket.room}` : ""}
            </span>

            <div className="duplicate-ticket-footer">
              <span className="duplicate-vote-count">
                <ThumbsUp size={13} />
                {votesCount} {votesCount === 1 ? "vote" : "votes"}
              </span>

              <div className="duplicate-ticket-actions">
                <Link
                  to={`/reporter/tickets/${ticketId}`}
                  className="duplicate-details-link"
                >
                  <span>View details</span>
                  <ArrowUpRight size={14} />
                </Link>

                <button
                  type="button"
                  className={`duplicate-vote-button ${hasVoted ? "voted" : ""}`}
                  onClick={() => onVote(ticketId)}
                  disabled={isVoting || Boolean(votingId) || hasVoted}
                >
                  {isVoting ? (
                    <Loader2 size={14} className="loading-icon" />
                  ) : (
                    <ThumbsUp size={14} />
                  )}
                  <span>
                    {hasVoted
                      ? "Voted"
                      : isVoting
                        ? "Voting..."
                        : "Vote instead"}
                  </span>
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

// Create and submit a new campus issue.
function CreateTicket() {
  const [form, setForm] = useState(initialForm);
  const [suggestions, setSuggestions] = useState([]);
  const [checkedDuplicates, setCheckedDuplicates] = useState(false);
  const [duplicateConflict, setDuplicateConflict] = useState(null);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [toast, setToast] = useState(null);

  // Simple local vote state and in-flight guard against double-clicks.
  const [votingId, setVotingId] = useState("");
  const [votedIds, setVotedIds] = useState({});
  const inFlightVoteRef = useRef(false);

  // Update the form whenever a field changes.
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    // Require a fresh duplicate check after editing the issue.
    setCheckedDuplicates(false);
    setSuggestions([]);
    setDuplicateConflict(null);
    setError("");
    setSuccess("");
  }

  // Update displayed vote count in whichever duplicate list contains the ticket.
  function updateMatchVoteCount(ticketId, nextCount) {
    const applyUpdate = (list) =>
      list.map((item) =>
        item._id === ticketId ? { ...item, votesCount: nextCount } : item
      );

    setSuggestions((previous) => applyUpdate(previous));
    setDuplicateConflict((previous) =>
      previous
        ? { ...previous, matches: applyUpdate(previous.matches) }
        : previous
    );
  }

  // Vote on a matched existing complaint instead of creating a duplicate.
  async function handleVoteInstead(ticketId) {
    if (!ticketId || inFlightVoteRef.current || votedIds[ticketId]) return;

    inFlightVoteRef.current = true;
    setVotingId(ticketId);

    try {
      const response = await api.post(`/votes/${ticketId}/vote`);
      const nextCount = response.data?.votesCount;

      if (typeof nextCount === "number") {
        updateMatchVoteCount(ticketId, nextCount);
      }

      setVotedIds((previous) => ({ ...previous, [ticketId]: true }));
      setToast({
        type: "success",
        message: response.data?.message || "Vote recorded successfully.",
      });
    } catch (requestError) {
      const status = requestError.response?.status;
      const backendMessage = requestError.response?.data?.message;

      if (status === 409) {
        setVotedIds((previous) => ({ ...previous, [ticketId]: true }));
        setToast({
          type: "error",
          message: "You have already voted",
        });
      } else if (status === 403) {
        setToast({
          type: "error",
          message: backendMessage || "You cannot vote for this complaint.",
        });
      } else {
        setToast({
          type: "error",
          message: getApiErrorMessage(
            requestError,
            "Unable to record your vote. Please try again."
          ),
        });
      }
    } finally {
      inFlightVoteRef.current = false;
      setVotingId("");
    }
  }

  // Check whether similar complaints already exist.
  async function handleDuplicateCheck(event) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setDuplicateConflict(null);
    setChecking(true);

    try {
      const response = await api.post(
        "/tickets/suggest",
        {
          title: form.title.trim(),
          description: form.description.trim(),
          building: form.building.trim(),
          room: form.room.trim(),
          assetType: form.assetType.trim(),
          issueType: form.issueType.trim(),
        },
        { timeout: 8000 }
      );

      // Read matched tickets returned by POST /api/tickets/suggest.
      const duplicateList = Array.isArray(response.data?.matches)
        ? response.data.matches
        : [];

      setSuggestions(duplicateList);
      setCheckedDuplicates(true);
    } catch {
      // Allow submission when the optional duplicate check fails.
      setCheckedDuplicates(true);
      setSuggestions([]);

      setError(
        "Unable to check similar complaints. You can still submit your complaint."
      );
    } finally {
      setChecking(false);
    }
  }

  // Validate and submit the complaint.
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setDuplicateConflict(null);
    setSubmitting(true);

    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        building: form.building.trim(),
        room: form.room.trim(),
        assetType: form.assetType.trim(),
        issueType: form.issueType.trim(),
      };

      const response = await api.post("/tickets", payload);

      setSuccess(
        response.data.message || "Your complaint was submitted successfully."
      );

      // Clear the form after successful submission.
      setForm(initialForm);
      setSuggestions([]);
      setCheckedDuplicates(false);
      setDuplicateConflict(null);
    } catch (requestError) {
      const status = requestError.response?.status;
      const data = requestError.response?.data;

      // Show a dedicated duplicate panel on 409 while keeping all form inputs intact.
      if (status === 409 && data?.duplicateDetected) {
        const matches = Array.isArray(data.matches) ? data.matches : [];
        setDuplicateConflict({
          message:
            data.message ||
            "Similar complaints already exist. Consider supporting an existing ticket.",
          matches,
        });
        setSuggestions([]);
        setCheckedDuplicates(false);
        return;
      }

      setError(
        getApiErrorMessage(
          requestError,
          "Unable to submit your complaint. Please try again."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-container create-ticket-page">
      {/* Page heading and introduction. */}
      <div className="create-ticket-heading">
        <div>
          <span className="create-ticket-eyebrow">CAMPUS OPERATIONS</span>
          <h1>Report an Issue</h1>
          <p>
            Help improve your campus by reporting maintenance and safety
            concerns.
          </p>
        </div>

        <div className="create-ticket-heading-icon">
          <FilePlus2 size={25} />
        </div>
      </div>

      {/* Main complaint form. */}
      <form className="create-ticket-form surface" onSubmit={handleSubmit}>
        <div className="create-ticket-section-heading">
          <h2>Issue Details</h2>
          <p>Provide accurate information about the issue.</p>
        </div>

        <div className="create-ticket-field">
          <label htmlFor="title">Issue Title *</label>
          <input
            id="title"
            name="title"
            type="text"
            maxLength={120}
            placeholder="e.g. Electrical sparks near exposed wire"
            value={form.title}
            onChange={handleChange}
            required
          />
        </div>

        <div className="create-ticket-field">
          <label htmlFor="description">Description *</label>
          <textarea
            id="description"
            name="description"
            rows={5}
            maxLength={2000}
            placeholder="Describe the issue, its impact and any relevant details..."
            value={form.description}
            onChange={handleChange}
            required
          />
          <span className="create-ticket-helper">
            {form.description.length}/2000 characters
          </span>
        </div>

        <div className="create-ticket-grid">
          <div className="create-ticket-field">
            <label htmlFor="category">Category *</label>
            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              required
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {formatLabel(category)}
                </option>
              ))}
            </select>
          </div>

          <div className="create-ticket-field">
            <label htmlFor="visibility">Visibility *</label>
            <select
              id="visibility"
              name="visibility"
              value={form.visibility}
              onChange={handleChange}
              required
            >
              {visibilityOptions.map((option) => (
                <option key={option} value={option}>
                  {formatLabel(option)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="create-ticket-section-heading">
          <h2>Location Information</h2>
          <p>Tell us where the issue is located.</p>
        </div>

        <div className="create-ticket-grid">
          <div className="create-ticket-field">
            <label htmlFor="building">Building *</label>
            <input
              id="building"
              name="building"
              type="text"
              placeholder="e.g. Main Building"
              value={form.building}
              onChange={handleChange}
              required
            />
          </div>

          <div className="create-ticket-field">
            <label htmlFor="room">Room Number</label>
            <input
              id="room"
              name="room"
              type="text"
              maxLength={50}
              placeholder="e.g. 204"
              value={form.room}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="create-ticket-grid">
          <div className="create-ticket-field">
            <label htmlFor="assetType">Asset Type</label>
            <input
              id="assetType"
              name="assetType"
              type="text"
              maxLength={100}
              placeholder="e.g. Electrical wiring"
              value={form.assetType}
              onChange={handleChange}
            />
          </div>

          <div className="create-ticket-field">
            <label htmlFor="issueType">Issue Type</label>
            <input
              id="issueType"
              name="issueType"
              type="text"
              maxLength={100}
              placeholder="e.g. Electrical hazard"
              value={form.issueType}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Display validation and API feedback. */}
        {error && (
          <div className="create-ticket-message error-message" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="create-ticket-message success-message" role="status">
            <CheckCircle2 size={18} />
            <span>{success}</span>
          </div>
        )}

        {/* Prominent 409 duplicate-conflict panel. */}
        {duplicateConflict && (
          <section
            className="duplicate-conflict-panel"
            role="alert"
            aria-labelledby="duplicate-conflict-title"
          >
            <div className="duplicate-conflict-header">
              <div className="duplicate-conflict-icon">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 id="duplicate-conflict-title">
                  This issue is already reported
                </h3>
                <p>
                  {duplicateConflict.message} Your form details have been kept
                  so you can edit and resubmit if this is a different issue.
                </p>
              </div>
            </div>

            {duplicateConflict.matches.length > 0 && (
              <DuplicateMatchesList
                matches={duplicateConflict.matches}
                votingId={votingId}
                votedIds={votedIds}
                onVote={handleVoteInstead}
              />
            )}
          </section>
        )}

        {/* Duplicate detection section. */}
        <div className="duplicate-check-section">
          <div>
            <h3>Check for Similar Issues</h3>
            <p>
              Check whether someone has already reported a similar issue in
              this location.
            </p>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={handleDuplicateCheck}
            disabled={
              checking ||
              !form.title.trim() ||
              !form.description.trim() ||
              !form.building.trim()
            }
          >
            {checking ? (
              <Loader2 size={17} className="loading-icon" />
            ) : (
              <Search size={17} />
            )}
            {checking ? "Checking..." : "Check Similar Issues"}
          </button>
        </div>

        {/* Show any similar tickets returned by the backend. */}
        {checkedDuplicates && (
          <div className="duplicate-results" role="status">
            {suggestions.length > 0 ? (
              <>
                <h3>Similar Reports Found</h3>
                <p>
                  Review these existing reports or vote on one instead of
                  submitting a duplicate.
                </p>

                <DuplicateMatchesList
                  matches={suggestions}
                  votingId={votingId}
                  votedIds={votedIds}
                  onVote={handleVoteInstead}
                />
              </>
            ) : (
              <div className="no-duplicates">
                <CheckCircle2 size={19} />
                <span>No similar reports were found. You can submit your issue.</span>
              </div>
            )}
          </div>
        )}

        {/* Submit the complaint after duplicate checking. */}
        <div className="create-ticket-actions">
          <button
            className="primary-button"
            type="submit"
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 size={17} className="loading-icon" />
            ) : (
              <Send size={17} />
            )}
            {submitting ? "Submitting..." : "Submit Complaint"}
          </button>
        </div>
      </form>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default CreateTicket;
