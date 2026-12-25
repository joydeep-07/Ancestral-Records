import { useEffect, useState } from 'react';
import { X, Save, Users } from 'lucide-react';

export default function PersonFormModal({
  open,
  mode, // 'new' | 'edit' | 'parent' | 'spouse' | 'child'
  targetPerson,
  people,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(getEmptyForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const byId = new Map(people.map((p) => [String(p._id), p]));

    if ((mode === 'edit' || mode === 'parent') && targetPerson) {
      const parentDocs = (targetPerson.parentIds || [])
        .map((id) => byId.get(String(id)))
        .filter(Boolean);
      const fatherDoc = parentDocs.find((p) => p.gender === 'M') || null;
      const motherDoc = parentDocs.find((p) => p.gender === 'F') || null;
      const extraParentIds = parentDocs
        .filter((p) => p !== fatherDoc && p !== motherDoc)
        .map((p) => String(p._id));

      if (mode === 'parent') {
        setForm({
          ...getEmptyForm(),
          status: 'pending',
          fatherId: fatherDoc ? String(fatherDoc._id) : '',
          fatherName: fatherDoc ? fatherDoc.fullName : '',
          motherId: motherDoc ? String(motherDoc._id) : '',
          motherName: motherDoc ? motherDoc.fullName : '',
          extraParentIds,
          ancestralVillage: targetPerson.ancestralVillage || '',
          gotra: targetPerson.gotra || '',
        });
      } else {
        setForm({
          fullName: targetPerson.fullName || '',
          gender: targetPerson.gender || 'Unknown',
          status: targetPerson.status || 'pending',
          generationHint: targetPerson.generationHint ?? 0,
          fatherId: fatherDoc ? String(fatherDoc._id) : '',
          fatherName: fatherDoc ? fatherDoc.fullName : '',
          motherId: motherDoc ? String(motherDoc._id) : '',
          motherName: motherDoc ? motherDoc.fullName : '',
          extraParentIds,
          spouseIds: (targetPerson.spouseIds || []).map(String),
          birthDate: targetPerson.birthDate || '',
          deathDate: targetPerson.deathDate || '',
          birthPlace: targetPerson.birthPlace || '',
          ancestralVillage: targetPerson.ancestralVillage || '',
          occupation: targetPerson.occupation || '',
          gotra: targetPerson.gotra || '',
          maidenName: targetPerson.maidenName || '',
          linkedEmail: targetPerson.emailMasked ? '' : targetPerson.linkedEmail || '',
          sendInvite: !targetPerson.hasLinkedEmail,
          notes: targetPerson.notes || '',
          sourcesText: (targetPerson.sources || []).join('\n'),
        });
      }
    } else {
      const base = getEmptyForm();
      if (mode === 'spouse' && targetPerson) {
        base.generationHint = targetPerson.generationHint ?? 0;
        base.spouseIds = [String(targetPerson._id)];
      } else if (mode === 'child' && targetPerson) {
        base.generationHint = (targetPerson.generationHint ?? 0) + 1;
        const primary = byId.get(String(targetPerson._id));
        const coParent =
          targetPerson.spouseIds?.length === 1
            ? byId.get(String(targetPerson.spouseIds[0]))
            : null;
        for (const parent of [primary, coParent].filter(Boolean)) {
          if (parent.gender === 'M' && !base.fatherId) {
            base.fatherId = String(parent._id);
            base.fatherName = parent.fullName;
          } else if (parent.gender === 'F' && !base.motherId) {
            base.motherId = String(parent._id);
            base.motherName = parent.fullName;
          } else {
            base.extraParentIds.push(String(parent._id));
          }
        }
        base.ancestralVillage = targetPerson.ancestralVillage || '';
        base.gotra = targetPerson.gotra || '';
      }
      setForm(base);
    }
  }, [open, mode, targetPerson, people]);

  if (!open) return null;

  const isParentMode = mode === 'parent' && Boolean(targetPerson);

  const heading = isParentMode
    ? `Add Parents of ${targetPerson.fullName}`
    : mode === 'edit'
      ? `Edit ${targetPerson?.fullName || 'Person'}`
      : mode === 'spouse'
        ? `Add Spouse of ${targetPerson?.fullName}`
        : mode === 'child'
          ? `Add Child of ${targetPerson?.fullName}`
          : 'Add Family Member';

  const otherPeople = people.filter(
    (p) =>
      (mode !== 'edit' && mode !== 'parent') ||
      String(p._id) !== String(targetPerson?._id)
  );
  const fatherOptions = otherPeople.filter((p) => p.gender !== 'F');
  const motherOptions = otherPeople.filter((p) => p.gender !== 'M');

  function toggleSpouse(id) {
    setForm((prev) => {
      const set = new Set(prev.spouseIds);
      if (set.has(id)) set.delete(id);
      else set.add(id);
      return { ...prev, spouseIds: [...set] };
    });
  }

  function handleFatherNameInput(value) {
    const match = fatherOptions.find(
      (p) => p.fullName.trim().toLowerCase() === value.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      fatherName: value,
      fatherId: match ? String(match._id) : '',
    }));
  }

  function handleMotherNameInput(value) {
    const match = motherOptions.find(
      (p) => p.fullName.trim().toLowerCase() === value.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      motherName: value,
      motherId: match ? String(match._id) : '',
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    // Dedicated "Add Parents" flow: requires at least Father's Name or Mother's Name
    if (isParentMode) {
      if (!form.fatherName.trim() && !form.motherName.trim()) {
        setError("Please enter at least a father's name or a mother's name.");
        return;
      }
      setBusy(true);
      try {
        const parentIds = [...form.extraParentIds];
        if (form.fatherId) parentIds.push(form.fatherId);
        if (form.motherId) parentIds.push(form.motherId);

        const payload = {
          parentIds: [...new Set(parentIds)],
          parentAncestralVillage: form.ancestralVillage.trim(),
          parentGotra: form.gotra.trim(),
          parentStatus: form.status,
        };
        if (!form.fatherId && form.fatherName.trim()) {
          payload.fatherName = form.fatherName.trim();
        }
        if (!form.motherId && form.motherName.trim()) {
          payload.motherName = form.motherName.trim();
        }

        await onSave(payload, targetPerson._id);
        onClose();
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!form.fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    setBusy(true);
    try {
      const parentIds = [...form.extraParentIds];
      if (form.fatherId) parentIds.push(form.fatherId);
      if (form.motherId) parentIds.push(form.motherId);

      const payload = {
        fullName: form.fullName.trim(),
        gender: form.gender,
        status: form.status,
        generationHint: Number(form.generationHint) || 0,
        parentIds: [...new Set(parentIds)],
        spouseIds: form.spouseIds,
        birthDate: form.birthDate.trim(),
        deathDate: form.deathDate.trim(),
        birthPlace: form.birthPlace.trim(),
        ancestralVillage: form.ancestralVillage.trim(),
        occupation: form.occupation.trim(),
        gotra: form.gotra.trim(),
        maidenName: form.maidenName.trim(),
        notes: form.notes.trim(),
        sources: form.sourcesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      const trimmedEmail = form.linkedEmail.trim().toLowerCase();
      if (mode !== 'edit') {
        if (trimmedEmail) {
          payload.linkedEmail = trimmedEmail;
          payload.sendInvite = Boolean(form.sendInvite);
        }
      } else {
        // On edit: only send linkedEmail if user typed one, OR cleared an unmasked email
        const hadUnmaskedEmail = Boolean(targetPerson?.linkedEmail && !targetPerson?.emailMasked);
        if (trimmedEmail) {
          payload.linkedEmail = trimmedEmail;
          payload.sendInvite = Boolean(form.sendInvite);
        } else if (hadUnmaskedEmail && !trimmedEmail) {
          payload.linkedEmail = '';
        }
      }

      if (!form.fatherId && form.fatherName.trim()) {
        payload.fatherName = form.fatherName.trim();
      }
      if (!form.motherId && form.motherName.trim()) {
        payload.motherName = form.motherName.trim();
      }

      await onSave(payload, mode === 'edit' ? targetPerson._id : null);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#1f2933]/40 backdrop-blur-[1px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className={`relative z-10 w-full ${
          isParentMode ? 'max-w-lg' : 'max-w-2xl'
        } max-h-[90vh] bg-[#faf7f2] rounded-2xl border border-[#e6ddd0] shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="px-6 py-4 bg-white border-b border-[#e6ddd0] flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {isParentMode && <Users className="w-5 h-5 text-[#9a6b2f] shrink-0" />}
            <h2 className="font-display text-2xl font-semibold text-[#1f4037] truncate">
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#f2ece1] flex items-center justify-center text-[#5c6670] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isParentMode ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <p className="text-xs text-[#5c6670] leading-relaxed">
              Enter the father&apos;s name, mother&apos;s name, or both. New names are saved as separate family nodes and automatically linked as parents and spouses.
            </p>

            <div className="space-y-4">
              <ParentField
                label="Father's Name"
                listId="father-suggestions"
                value={form.fatherName}
                selectedId={form.fatherId}
                options={fatherOptions}
                placeholder="Enter father's name"
                onTextChange={handleFatherNameInput}
                onSelectChange={(id) => {
                  const picked = fatherOptions.find((p) => String(p._id) === id);
                  setForm((prev) => ({
                    ...prev,
                    fatherId: id,
                    fatherName: picked ? picked.fullName : '',
                  }));
                }}
              />

              <ParentField
                label="Mother's Name"
                listId="mother-suggestions"
                value={form.motherName}
                selectedId={form.motherId}
                options={motherOptions}
                placeholder="Enter mother's name"
                onTextChange={handleMotherNameInput}
                onSelectChange={(id) => {
                  const picked = motherOptions.find((p) => String(p._id) === id);
                  setForm((prev) => ({
                    ...prev,
                    motherId: id,
                    motherName: picked ? picked.fullName : '',
                  }));
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Field
                label="Ancestral Village"
                value={form.ancestralVillage}
                onChange={(v) => setForm({ ...form, ancestralVillage: v })}
                placeholder="Optional"
              />
              <Field
                label="Gotra / Lineage"
                value={form.gotra}
                onChange={(v) => setForm({ ...form, gotra: v })}
                placeholder="Optional"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                Verification Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              >
                <option value="pending">Pending Verification</option>
                <option value="verified">Verified</option>
              </select>
            </div>

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Enter full name (or Unknown Ancestor)"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                >
                  <option value="Unknown">Unknown</option>
                  <option value="M">Male</option>
                  <option value="F">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                  Verification Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                >
                  <option value="pending">Pending Verification</option>
                  <option value="verified">Verified</option>
                </select>
              </div>

              {/* Dedicated Father's Name & Mother's Name fields */}
              <ParentField
                label="Father's Name"
                listId="father-suggestions"
                value={form.fatherName}
                selectedId={form.fatherId}
                options={fatherOptions}
                placeholder="Enter father's name"
                onTextChange={handleFatherNameInput}
                onSelectChange={(id) => {
                  const picked = fatherOptions.find((p) => String(p._id) === id);
                  setForm((prev) => ({
                    ...prev,
                    fatherId: id,
                    fatherName: picked ? picked.fullName : '',
                  }));
                }}
              />

              <ParentField
                label="Mother's Name"
                listId="mother-suggestions"
                value={form.motherName}
                selectedId={form.motherId}
                options={motherOptions}
                placeholder="Enter mother's name"
                onTextChange={handleMotherNameInput}
                onSelectChange={(id) => {
                  const picked = motherOptions.find((p) => String(p._id) === id);
                  setForm((prev) => ({
                    ...prev,
                    motherId: id,
                    motherName: picked ? picked.fullName : '',
                  }));
                }}
              />

              <Field
                label="Birth Date"
                value={form.birthDate}
                onChange={(v) => setForm({ ...form, birthDate: v })}
                placeholder="e.g. 1942 or 1942-08-15"
              />
              <Field
                label="Death Date"
                value={form.deathDate}
                onChange={(v) => setForm({ ...form, deathDate: v })}
                placeholder="Leave blank if living"
              />
              <Field
                label="Birthplace"
                value={form.birthPlace}
                onChange={(v) => setForm({ ...form, birthPlace: v })}
                placeholder="City, State"
              />
              <Field
                label="Ancestral Village"
                value={form.ancestralVillage}
                onChange={(v) => setForm({ ...form, ancestralVillage: v })}
                placeholder="Village / Origin"
              />
              <Field
                label="Gotra / Lineage"
                value={form.gotra}
                onChange={(v) => setForm({ ...form, gotra: v })}
                placeholder="Optional"
              />
              <Field
                label="Maiden Name"
                value={form.maidenName}
                onChange={(v) => setForm({ ...form, maidenName: v })}
                placeholder="Optional"
              />
              <Field
                label="Occupation"
                value={form.occupation}
                onChange={(v) => setForm({ ...form, occupation: v })}
                placeholder="Optional"
              />
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                  Generation Hint
                </label>
                <input
                  type="number"
                  value={form.generationHint}
                  onChange={(e) => setForm({ ...form, generationHint: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                />
              </div>
            </div>

            {/* Member email access grant (available in both Add and Edit panels) */}
            <div className="bg-white rounded-xl border border-[#e6ddd0] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#1f4037]">
                  Member Email (Allow Login Access)
                </label>
                {mode === 'edit' && targetPerson?.hasLinkedEmail && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      targetPerson.inviteStatus === 'joined'
                        ? 'bg-[#e9f0ed] text-[#1f4037]'
                        : 'bg-[#f6efe4] text-[#9a6b2f]'
                    }`}
                  >
                    {targetPerson.inviteStatus}
                  </span>
                )}
              </div>
              <input
                type="email"
                value={form.linkedEmail}
                onChange={(e) => {
                  const next = e.target.value;
                  const changedFromExisting =
                    mode === 'edit' &&
                    next.trim().toLowerCase() !==
                      String(targetPerson?.linkedEmail || '').toLowerCase();
                  setForm((prev) => ({
                    ...prev,
                    linkedEmail: next,
                    sendInvite: changedFromExisting && next.trim() ? true : prev.sendInvite,
                  }));
                }}
                placeholder={
                  mode === 'edit' && targetPerson?.emailMasked
                    ? targetPerson.linkedEmail
                    : 'relative@example.com'
                }
                className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
              {form.linkedEmail.trim() ? (
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.sendInvite}
                    onChange={(e) => setForm({ ...form, sendInvite: e.target.checked })}
                    className="mt-0.5 accent-[#1f4037]"
                  />
                  <span className="text-xs text-[#5c6670]">
                    Send an invitation email so they can log in with this address and view the tree from their perspective.
                  </span>
                </label>
              ) : (
                <p className="text-[11px] text-[#5c6670]">
                  Add this relative&apos;s email so they can sign in and view the shared family tree.
                </p>
              )}
            </div>

            {/* Spouse Link Selector */}
            {otherPeople.length > 0 && (
              <div className="pt-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1.5">
                  Spouse(s)
                </div>
                <div className="max-h-28 overflow-y-auto bg-white rounded-xl border border-[#d8cdbc] p-2 flex flex-wrap gap-1.5">
                  {otherPeople.map((p) => {
                    const active = form.spouseIds.includes(String(p._id));
                    return (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => toggleSpouse(String(p._id))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'bg-[#1f4037] text-[#faf7f2]'
                            : 'bg-[#faf7f2] text-[#1f2933] border border-[#e6ddd0] hover:border-[#9a6b2f]'
                        }`}
                      >
                        {p.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                Notes &amp; Oral History
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Stories, migrations, context…"
                className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                Sources (one per line)
              </label>
              <textarea
                rows={2}
                value={form.sourcesText}
                onChange={(e) => setForm({ ...form, sourcesText: e.target.value })}
                placeholder="e.g. 1951 census record&#10;Interview with grandmother (2024)"
                className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}
          </div>
        )}

        <div className="px-6 py-4 bg-white border-t border-[#e6ddd0] flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#d8cdbc] text-xs font-medium text-[#5c6670] hover:bg-[#f2ece1] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-60 text-[#faf7f2] text-xs font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {busy
              ? 'Saving…'
              : isParentMode
                ? 'Save Parents'
                : mode === 'edit'
                  ? 'Save Changes'
                  : 'Create Record'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ParentField({
  label,
  listId,
  value,
  selectedId,
  options,
  placeholder,
  onTextChange,
  onSelectChange,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670]">
          {label}
        </label>
        {selectedId ? (
          <span className="text-[10px] font-medium text-[#1f4037] bg-[#e9f0ed] px-1.5 py-0.5 rounded-full">
            Linked
          </span>
        ) : value.trim() ? (
          <span className="text-[10px] font-medium text-[#9a6b2f] bg-[#f6efe4] px-1.5 py-0.5 rounded-full">
            New node
          </span>
        ) : null}
      </div>

      <input
        type="text"
        list={listId}
        value={value}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
      />

      {options.length > 0 && (
        <>
          <datalist id={listId}>
            {options.map((p) => (
              <option key={p._id} value={p.fullName} />
            ))}
          </datalist>
          <select
            value={selectedId}
            onChange={(e) => onSelectChange(e.target.value)}
            aria-label={`Select existing ${label}`}
            className="w-full px-3 py-1.5 rounded-lg border border-[#e6ddd0] bg-[#faf7f2]/70 text-xs text-[#5c6670] focus:outline-none focus:border-[#1f4037]"
          >
            <option value="">Or pick an existing record…</option>
            {options.map((p) => (
              <option key={p._id} value={String(p._id)}>
                {p.fullName}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 rounded-xl border border-[#d8cdbc] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
      />
    </div>
  );
}

function getEmptyForm() {
  return {
    fullName: '',
    gender: 'Unknown',
    status: 'pending',
    generationHint: 0,
    fatherId: '',
    fatherName: '',
    motherId: '',
    motherName: '',
    extraParentIds: [],
    spouseIds: [],
    birthDate: '',
    deathDate: '',
    birthPlace: '',
    ancestralVillage: '',
    occupation: '',
    gotra: '',
    maidenName: '',
    linkedEmail: '',
    sendInvite: true,
    notes: '',
    sourcesText: '',
  };
}
