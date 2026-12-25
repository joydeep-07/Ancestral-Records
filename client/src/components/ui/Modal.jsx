import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  maxWidthClass = 'max-w-lg',
  title,
  titleClassName = 'text-lg font-semibold tracking-tight text-[var(--text-primary)] truncate',
  icon: Icon,
  asForm = false,
  onSubmit,
  flexColumn = false,
  children,
}) {
  if (!open) return null;

  const Wrapper = asForm ? 'form' : 'div';
  const wrapperProps = asForm ? { onSubmit } : {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]"
        onClick={onClose}
      />
      <Wrapper
        {...wrapperProps}
        className={`relative z-10 w-full ${maxWidthClass} ${
          flexColumn ? 'max-h-[90vh] flex flex-col ' : ''
        }bg-[var(--bg-secondary)] rounded-sm border border-[var(--border-primary)] shadow-[var(--shadow-floating)] overflow-hidden animate-fade-slide`}
      >
        <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-secondary)] flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {Icon && <Icon className="w-4 h-4 text-[var(--accent-amber)] shrink-0" />}
            <h2 className={titleClassName}>{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </Wrapper>
    </div>
  );
}
