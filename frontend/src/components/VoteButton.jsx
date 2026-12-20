import { useRef, useState } from "react";
import { Loader2, ThumbsUp } from "lucide-react";

import api from "../services/api";
import { getApiErrorMessage } from "../utils/ticketFormatters.js";
import "./VoteButton.css";

// Reusable community vote button with duplicate-click guard, live count, and status handling.
function VoteButton({
  ticketId,
  votesCount = 0,
  hasVoted = false,
  isOwner = false,
  isRestricted = false,
  label = "Vote",
  votedLabel = "Voted",
  showCount = true,
  className = "",
  onVoted,
  onNotify,
}) {
  const [loading, setLoading] = useState(false);
  const [localResult, setLocalResult] = useState(null);
  const inFlightRef = useRef(false);

  const matchesCurrentTicket = localResult?.ticketId === ticketId;
  const effectiveHasVoted = Boolean(
    hasVoted || (matchesCurrentTicket && localResult.hasVoted)
  );
  const effectiveCount =
    matchesCurrentTicket && typeof localResult.votesCount === "number"
      ? localResult.votesCount
      : Number(votesCount) || 0;

  const isDisabled = loading || effectiveHasVoted || isOwner || isRestricted;

  const buttonTitle = isRestricted
    ? "Restricted complaints cannot receive community votes"
    : isOwner
      ? "You cannot vote for your own complaint"
      : effectiveHasVoted
        ? "You have already voted for this complaint"
        : "Support this complaint";

  const handleVote = async (event) => {
    event?.stopPropagation?.();
    if (!ticketId || isDisabled || inFlightRef.current) return;

    inFlightRef.current = true;
    setLoading(true);

    try {
      const response = await api.post(`/votes/${ticketId}/vote`);
      const data = response.data || {};
      const nextCount =
        typeof data.votesCount === "number"
          ? data.votesCount
          : effectiveCount + 1;

      setLocalResult({
        ticketId,
        hasVoted: true,
        votesCount: nextCount,
      });

      onVoted?.({
        ticketId,
        votesCount: nextCount,
        riskScore: data.riskScore,
        priority: data.priority,
        scoreBreakdown: data.scoreBreakdown,
        hasVoted: true,
      });

      onNotify?.({
        type: "success",
        message: data.message || "Vote recorded successfully.",
      });
    } catch (requestError) {
      const status = requestError.response?.status;
      const backendMessage = requestError.response?.data?.message;

      if (status === 409) {
        setLocalResult({
          ticketId,
          hasVoted: true,
          votesCount: effectiveCount,
        });

        onVoted?.({
          ticketId,
          hasVoted: true,
        });

        onNotify?.({
          type: "error",
          message: backendMessage || "You have already voted for this complaint.",
        });
      } else if (status === 403) {
        onNotify?.({
          type: "error",
          message: backendMessage || "You cannot vote for this complaint.",
        });
      } else {
        onNotify?.({
          type: "error",
          message: getApiErrorMessage(
            requestError,
            "Unable to record your vote. Please try again."
          ),
        });
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const buttonText = loading
    ? "Voting..."
    : effectiveHasVoted
      ? votedLabel
      : isRestricted
        ? "Restricted"
        : isOwner
          ? "Your report"
          : label;

  return (
    <button
      type="button"
      className={`cf-vote-button ${effectiveHasVoted ? "voted" : ""} ${
        isOwner || isRestricted ? "restricted" : ""
      } ${className}`.trim()}
      onClick={handleVote}
      disabled={isDisabled}
      title={buttonTitle}
      aria-label={
        showCount ? `${buttonText} (${effectiveCount} votes)` : buttonText
      }
      aria-pressed={effectiveHasVoted}
    >
      {loading ? (
        <Loader2 size={14} className="spin-icon" />
      ) : (
        <ThumbsUp size={14} />
      )}
      <span>{buttonText}</span>
      {showCount && (
        <span className="cf-vote-count">{effectiveCount}</span>
      )}
    </button>
  );
}

export default VoteButton;
