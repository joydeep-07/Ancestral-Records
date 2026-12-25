export default function Toast({ toast }) {
  if (!toast) return null;

  return (
    <div
      className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-sm text-xs font-medium border backdrop-blur-md animate-fade-slide shadow-[var(--shadow-floating)] ${
        toast.type === 'error'
          ? 'bg-[var(--accent-danger-bg)] border-[var(--accent-danger-border)] text-[var(--accent-danger)]'
          : 'bg-[var(--bg-elevated)] border-[var(--btn-primary-border)] text-[var(--text-primary)]'
      }`}
    >
      {toast.message}
    </div>
  );
}
