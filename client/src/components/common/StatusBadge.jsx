export function VerificationBadge({ status, compact = false }) {
  const isVerified = status === 'verified';
  const paddingClass = compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[10.5px]';

  if (isVerified) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 ${paddingClass} rounded-xs bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] text-[var(--accent-verified)] font-medium`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-verified)]" />
        Verified
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 ${paddingClass} rounded-xs bg-[var(--accent-pending-bg)] border border-dashed border-[var(--accent-pending-border)] text-[var(--accent-pending)] font-medium`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-pending)]" />
      Pending
    </span>
  );
}

export function InviteStatusBadge({ status, tracked = false }) {
  const isJoined = status === 'joined';
  const sizingClass = tracked
    ? 'px-2 py-0.5 rounded-xs text-[9.5px] font-semibold uppercase tracking-wider shrink-0'
    : 'px-1.5 py-0.5 rounded-xs text-[9.5px] font-semibold uppercase';

  return (
    <span
      className={`${sizingClass} ${
        isJoined
          ? 'bg-[var(--accent-verified-bg)] text-[var(--accent-verified)]'
          : 'bg-[var(--accent-pending-bg)] text-[var(--accent-pending)]'
      }`}
    >
      {status}
    </span>
  );
}
