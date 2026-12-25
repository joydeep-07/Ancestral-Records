const VARIANT_CLASSES = {
  error:
    'text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5',
  success:
    'text-xs text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] rounded-sm px-3.5 py-2.5',
  info:
    'text-xs text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] rounded-sm px-3.5 py-2.5',
};

export default function AlertBanner({ variant = 'error', children, className = '' }) {
  if (!children) return null;
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.error;
  return <div className={`${styles}${className ? ` ${className}` : ''}`}>{children}</div>;
}
