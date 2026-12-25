import { Users, ClipboardList, Plus } from 'lucide-react';

export function EmptyTreeState({ hasOnlySelf, onAddParent, onAddSpouse, onAddChild, onAddFirst }) {
  if (hasOnlySelf) {
    return (
      <div className="mindmap-card border-dashed border-white/15 p-6 max-w-lg mx-auto text-center animate-fade-slide">
        <p className="text-lg font-semibold text-[#f3f3f3] tracking-tight">
          Your Family Map Starts Here
        </p>
        <p className="text-xs text-[#8f8f8f] mt-1.5 leading-relaxed">
          Your profile is anchored above. Add your parents, spouse, or children to begin building your multi-generational archive.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
          <button
            type="button"
            onClick={onAddParent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.09] hover:bg-white/[0.15] text-[#f3f3f3] text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#f5c147]" />
            Add Parents
          </button>
          <button
            type="button"
            onClick={onAddSpouse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#d8d8d8] border border-white/10 text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#f08454]" />
            Add Spouse
          </button>
          <button
            type="button"
            onClick={onAddChild}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-[#d8d8d8] border border-white/10 text-xs font-medium transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#d9468f]" />
            Add Child
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mindmap-card border-dashed border-white/15 p-10 max-w-md mx-auto text-center my-12 animate-fade-slide">
      <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 text-[#f5c147] flex items-center justify-center mx-auto mb-4">
        <Users className="w-6 h-6" />
      </div>
      <h2 className="text-xl font-semibold text-[#f3f3f3] tracking-tight">
        No Family Records Yet
      </h2>
      <p className="text-xs text-[#8f8f8f] mt-2 leading-relaxed">
        This archive begins completely empty. Start by adding your first family member, then link parents, spouses, and children.
      </p>
      <button
        type="button"
        onClick={onAddFirst}
        className="mt-5 mindmap-root-pill inline-flex items-center gap-2 px-5 py-2.5 text-[#f5f5f5] text-xs font-medium hover:bg-[#1c1c1c] transition cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 text-[#f5c147]" />
        Add First Person
      </button>
    </div>
  );
}

export function EmptyChecklistState({ onFocusInput }) {
  return (
    <div className="mindmap-card border-dashed border-white/15 p-10 text-center animate-fade-slide">
      <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 text-[#f5c147] flex items-center justify-center mx-auto mb-3">
        <ClipboardList className="w-6 h-6" />
      </div>
      <h3 className="text-xl font-semibold text-[#f3f3f3] tracking-tight">
        Your Research Ledger Is Empty
      </h3>
      <p className="text-xs text-[#8f8f8f] mt-1.5 max-w-sm mx-auto leading-relaxed">
        Track elders to interview, parish or temple registers to visit, and documents to verify across your family.
      </p>
      {onFocusInput && (
        <button
          type="button"
          onClick={onFocusInput}
          className="mt-4 mindmap-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#f5c147]" />
          Add First Research Task
        </button>
      )}
    </div>
  );
}
