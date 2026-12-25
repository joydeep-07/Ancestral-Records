import { Users, ClipboardList, Plus } from 'lucide-react';

export function EmptyTreeState({ hasOnlySelf, onAddParent, onAddSpouse, onAddChild, onAddFirst }) {
  if (hasOnlySelf) {
    return (
      <div className="bg-white/90 border border-dashed border-[#c7b89f] rounded-2xl p-6 max-w-lg mx-auto text-center shadow-xs">
        <p className="font-display text-2xl font-semibold text-[#1f4037]">
          Your Family Tree Starts Here
        </p>
        <p className="text-xs text-[#5c6670] mt-1.5 leading-relaxed">
          Your profile is anchored above. Add your parents, spouse, or children to begin building your multi-generational archive.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
          <button
            type="button"
            onClick={onAddParent}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1f4037] text-[#faf7f2] text-xs font-medium hover:bg-[#2d5a4e] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Parents
          </button>
          <button
            type="button"
            onClick={onAddSpouse}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f6efe4] text-[#9a6b2f] border border-[#9a6b2f]/30 text-xs font-medium hover:bg-[#efe3cf] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Spouse
          </button>
          <button
            type="button"
            onClick={onAddChild}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#1f4037] border border-[#d8cdbc] text-xs font-medium hover:bg-[#f2ece1] transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Child
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-dashed border-[#c7b89f] rounded-2xl p-10 max-w-md mx-auto text-center shadow-xs my-12">
      <div className="w-12 h-12 rounded-2xl bg-[#f6efe4] text-[#9a6b2f] flex items-center justify-center mx-auto mb-4">
        <Users className="w-6 h-6" />
      </div>
      <h2 className="font-display text-2xl font-semibold text-[#1f4037]">
        No Family Records Yet
      </h2>
      <p className="text-sm text-[#5c6670] mt-2 leading-relaxed">
        This archive begins completely empty. Start by adding your first family member, then link parents, spouses, and children.
      </p>
      <button
        type="button"
        onClick={onAddFirst}
        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] text-[#faf7f2] text-sm font-medium transition cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        Add First Person
      </button>
    </div>
  );
}

export function EmptyChecklistState({ onFocusInput }) {
  return (
    <div className="bg-white border border-dashed border-[#c7b89f] rounded-2xl p-10 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#f6efe4] text-[#9a6b2f] flex items-center justify-center mx-auto mb-3">
        <ClipboardList className="w-6 h-6" />
      </div>
      <h3 className="font-display text-2xl font-semibold text-[#1f4037]">
        Your Research Ledger Is Empty
      </h3>
      <p className="text-sm text-[#5c6670] mt-1.5 max-w-sm mx-auto">
        Track elders to interview, parish or temple registers to visit, and documents to verify across your family.
      </p>
      {onFocusInput && (
        <button
          type="button"
          onClick={onFocusInput}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] text-[#faf7f2] text-xs font-medium transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add First Research Task
        </button>
      )}
    </div>
  );
}
