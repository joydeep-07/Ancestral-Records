import { Search, X } from 'lucide-react';

export default function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search…',
  containerClassName = '',
  iconClassName = 'w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2',
  inputClassName = 'pl-8 pr-7 py-2 text-xs bg-transparent text-[var(--text-primary)] placeholder-[var(--input-placeholder)] focus:outline-none w-48 sm:w-56',
  clearIconClassName = 'w-3.5 h-3.5',
  clearAriaLabel,
}) {
  return (
    <div className={`relative ${containerClassName}`}>
      <Search className={iconClassName} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputClassName}
      />
      {value && (
        <button
          type="button"
          onClick={onClear}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label={clearAriaLabel}
        >
          <X className={clearIconClassName} />
        </button>
      )}
    </div>
  );
}
