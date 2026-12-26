import { TreePine, UserPlus, Menu } from 'lucide-react';
import ThemeToggle from '../common/ThemeToggle.jsx';

export default function MobileHeader({ open, onToggle, onAddPerson }) {
  return (
    <header className="md:hidden sticky top-0 z-30 h-14 bg-transparent border-b border-[var(--border-secondary)] px-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-0 min-w-0">
        <button
          type="button"
          onClick={onToggle}
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={open}
          className="w-9 h-9 text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <Menu size={16} />
        </button>
       
        <span className="font-display text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
         Ancestral Record
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <ThemeToggle />
        <button
          type="button"
          onClick={onAddPerson}
          className="bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium shrink-0 transition cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>
    </header>
  );
}
