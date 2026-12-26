import { BRANCH_OPTIONS } from '../../../constants/index.js';
import SearchInput from '../../../components/common/SearchInput.jsx';
import TreeRootPill from './TreeRootPill.jsx';
import TreeZoomControls from './TreeZoomControls.jsx';

export default function TreeToolbar({
  query,
  setQuery,
  branch,
  setBranch,
  activeRootId,
  activeRootPerson,
  prevGenerationPerson,
  nodeCount,
  hasActiveFilter,
  matchedCount,
  scale,
  onSetRoot,
  onSelectPerson,
  onAdjustZoom,
  onFit,
  onCenterSubject,
}) {
  return (
    <div className="absolute top-0 inset-x-0 z-20 bg-transparent px-5 sm:px-7 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
      <div className="flex flex-wrap items-center gap-2.5 pointer-events-auto">
        <SearchInput
          value={query}
          onChange={setQuery}
          onClear={() => setQuery('')}
          placeholder="Search name, village, relation…"
          containerClassName="hidden sm:block bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] focus-within:border-[var(--input-focus-border)] transition"
          iconClassName="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"
          inputClassName="pl-8 pr-7 py-1.5 text-[11.5px] bg-transparent text-[var(--text-primary)] placeholder-[var(--input-placeholder)] focus:outline-none w-48 sm:w-56"
          clearIconClassName="w-3 h-3"
          clearAriaLabel="Clear search"
        />

        {/* Branch Filters (in full-tree mode) */}
        {!activeRootId && (
          <div className="inline-flex items-center bg-[var(--bg-glass)] backdrop-blur-md rounded-sm border border-[var(--border-primary)] p-0.5">
            {BRANCH_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBranch(opt.id)}
                className={`px-2.5 py-1 rounded-xs text-[11px] font-medium transition cursor-pointer ${
                  branch === opt.id
                    ? 'bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Active Root Navigation Pill with Chevron Left Previous-Generation Button */}
        {activeRootPerson && (
          <TreeRootPill
            activeRootPerson={activeRootPerson}
            prevGenerationPerson={prevGenerationPerson}
            nodeCount={nodeCount}
            onSetRoot={onSetRoot}
            onSelectPerson={onSelectPerson}
          />
        )}

        {hasActiveFilter && (
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-xs bg-[var(--accent-pending-bg)] text-[var(--accent-pending)] border border-[var(--accent-pending-border)]">
            {matchedCount} of {nodeCount} shown
          </span>
        )}
      </div>

      <TreeZoomControls
        scale={scale}
        onAdjustZoom={onAdjustZoom}
        onFit={onFit}
        onCenterSubject={onCenterSubject}
      />
    </div>
  );
}
