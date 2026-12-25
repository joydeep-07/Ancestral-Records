import { Download, Upload } from 'lucide-react';
import Loading from '../../../components/common/Loading.jsx';

export default function DataBackupTab({
  isAdmin,
  busyAction,
  replaceExisting,
  onReplaceChange,
  onExport,
  onFileImport,
}) {
  const busy = Boolean(busyAction);
  const exporting = busyAction === 'export';
  const importing = busyAction === 'import';

  return (
    <>
      <div className="mindmap-card p-4 space-y-2.5">
        <div className="text-sm font-medium text-[var(--text-primary)]">Export JSON Backup</div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Download a complete backup of all family nodes, relationships, and research checklist items.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onExport}
          className="mindmap-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-sm text-xs font-medium cursor-pointer disabled:opacity-60"
        >
          {exporting ? (
            <Loading variant="button" label="Exporting…" />
          ) : (
            <>
              <Download className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Download Backup (.json)
            </>
          )}
        </button>
      </div>

      <div className="mindmap-card p-4 space-y-3">
        <div className="text-sm font-medium text-[var(--text-primary)]">Restore / Import JSON</div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Upload a previously exported backup file. Parent and spouse edges are automatically remapped.
        </p>
        {isAdmin && (
          <label className="flex items-center gap-2 text-xs text-[var(--text-body)] cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => onReplaceChange(e.target.checked)}
              className="accent-[var(--accent-amber)]"
            />
            Replace existing tree and checklist before importing
          </label>
        )}
        <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[var(--input-bg)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-primary)] text-xs font-medium cursor-pointer transition ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
          {importing ? (
            <Loading variant="button" label="Importing…" />
          ) : (
            <>
              <Upload className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
              <span>Choose JSON File</span>
            </>
          )}
          <input
            type="file"
            accept="application/json,.json"
            onChange={onFileImport}
            disabled={busy}
            className="hidden"
          />
        </label>
      </div>
    </>
  );
}
