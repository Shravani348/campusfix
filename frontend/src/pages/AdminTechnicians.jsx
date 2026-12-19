import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Mail,
  RefreshCw,
  UserCog,
} from "lucide-react";

import api from "../services/api";
import { formatDate, getApiErrorMessage } from "../utils/ticketFormatters.js";
import "./AdminShared.css";
import "./AdminTechnicians.css";

function AdminTechnicians() {
  const navigate = useNavigate();

  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchTechnicians = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/technicians");
      setTechnicians(
        Array.isArray(response.data?.technicians)
          ? response.data.technicians
          : []
      );
    } catch (err) {
      setError(
        getApiErrorMessage(err, "Unable to load technicians. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const response = await api.get("/admin/technicians");
        if (!active) return;

        setTechnicians(
          Array.isArray(response.data?.technicians)
            ? response.data.technicians
            : []
        );
        setError("");
      } catch (err) {
        if (!active) return;
        setError(
          getApiErrorMessage(err, "Unable to load technicians. Please try again.")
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

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <span className="admin-eyebrow">FIELD TEAM</span>
          <h1>Available Technicians</h1>
          <p>
            Verified accounts with database role <strong>technician</strong> and their
            live assignment workload.
          </p>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={fetchTechnicians}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => navigate("/admin/complaints/unassigned")}
          >
            <span>Assign Unassigned</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      {error && (
        <div className="admin-error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={fetchTechnicians}>
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="admin-loading-state surface">
          <RefreshCw size={22} className="spin-icon" />
          <span>Loading technician roster...</span>
        </div>
      ) : technicians.length === 0 ? (
        <div className="admin-empty-state surface">
          <div className="admin-empty-icon">
            <UserCog size={26} />
          </div>
          <h3>No technician accounts found</h3>
          <p>
            Add users with database role <strong>technician</strong> so they can be
            assigned campus complaints.
          </p>
        </div>
      ) : (
        <div className="admin-tech-grid">
          {technicians.map((tech) => (
            <article className="admin-tech-card surface" key={tech.id}>
              <div className="admin-tech-head">
                <div className="admin-tech-avatar">
                  {tech.name?.charAt(0)?.toUpperCase() || "T"}
                </div>
                <div className="admin-tech-identity">
                  <h3>{tech.name}</h3>
                  <span className="admin-tech-email">
                    <Mail size={13} />
                    {tech.email}
                  </span>
                </div>
                <span className="admin-tech-role-pill">Technician</span>
              </div>

              <div className="admin-tech-stats">
                <div className="admin-tech-stat">
                  <span>Assigned</span>
                  <strong className="blue">{tech.assignedCount ?? 0}</strong>
                </div>
                <div className="admin-tech-stat">
                  <span>In Progress</span>
                  <strong className="orange">{tech.inProgressCount ?? 0}</strong>
                </div>
                <div className="admin-tech-stat">
                  <span>Resolved</span>
                  <strong className="green">
                    {(tech.resolvedCount ?? 0) + (tech.closedCount ?? 0)}
                  </strong>
                </div>
              </div>

              <div className="admin-tech-footer">
                <span>Joined {formatDate(tech.createdAt)}</span>
                <span className="admin-tech-active-count">
                  {tech.activeCount ?? 0} active{" "}
                  {(tech.activeCount ?? 0) === 1 ? "task" : "tasks"}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminTechnicians;
