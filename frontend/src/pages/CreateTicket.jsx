
import { useState } from "react";
import { AlertCircle, CheckCircle2, FilePlus2, Loader2, Search, Send } from "lucide-react";

import api from "../services/api";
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

// Display category names in a readable format.
function formatLabel(value) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Create and submit a new campus issue.
function CreateTicket() {
  const [form, setForm] = useState(initialForm);
  const [suggestions, setSuggestions] = useState([]);
  const [checkedDuplicates, setCheckedDuplicates] = useState(false);
  const [checking, setChecking] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
    setError("");
    setSuccess("");
  }

  // Check whether similar complaints already exist.
  async function handleDuplicateCheck(event) {
    event.preventDefault();

    setError("");
    setSuccess("");
    setChecking(true);

    try {
      const response = await api.post(
        "/tickets/suggest",
        {
          title: form.title.trim(),
          description: form.description.trim(),
          building: form.building.trim(),
          room: form.room.trim(),
        },
        { timeout: 8000 }
      );

      // Read suggestions returned by the backend.
      const result = response.data;
      const duplicateList = Array.isArray(result)
        ? result
        : result.suggestions || result.tickets || [];

      setSuggestions(duplicateList);
      setCheckedDuplicates(true);
    } catch (requestError) {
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
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to submit your complaint. Please try again."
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
                  Review these existing reports before submitting your issue.
                </p>

                {suggestions.map((ticket, index) => (
                  <div
                    className="duplicate-ticket"
                    key={ticket._id || index}
                  >
                    <strong>{ticket.title || "Similar campus issue"}</strong>
                    <span>
                      {ticket.building || "Location unavailable"}
                      {ticket.room ? ` Â· Room ${ticket.room}` : ""}
                    </span>
                    <span>
                      Status: {formatLabel(ticket.status || "open")}
                    </span>
                  </div>
                ))}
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
    </div>
  );
}

export default CreateTicket;


