import { BadgeCheck, Clock3 } from "lucide-react";

export function VerificationBadge({ status, compact = false }) {
  const isVerified = status === "verified";

  if (isVerified) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-[#3897F0]"
        title="Verified profile"
        aria-label="Verified profile"
      >
        <BadgeCheck
          className={`${compact ? "w-4 h-4" : "w-[18px] h-[18px]"} fill-[#3897F0] text-white`}
          strokeWidth={2.5}
        />
        <span className="text-[11px] font-semibold text-[#3897F0]">
          Verified
        </span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[10.5px]"
      } rounded-full border border-dashed border-[var(--accent-pending-border)] bg-[var(--accent-pending-bg)] font-medium text-[var(--accent-pending)]`}
    >
      <Clock3 className="h-3 w-3" />
      Pending
    </span>
  );
}

export function InviteStatusBadge({ status, tracked = false }) {
  const isJoined = status === "joined";

  const sizingClass = tracked
    ? "px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider shrink-0"
    : "px-2 py-0.5 text-[9.5px] font-semibold uppercase";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full ${sizingClass} ${
        isJoined
          ? "bg-[#3897F0]/10 text-[#3897F0]"
          : "bg-[var(--accent-pending-bg)] text-[var(--accent-pending)]"
      }`}
    >
      {isJoined ? (
        <BadgeCheck className="h-3 w-3" />
      ) : (
        <Clock3 className="h-3 w-3" />
      )}
      {status}
    </span>
  );
}
