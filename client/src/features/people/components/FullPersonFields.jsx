import { GENDER_OPTIONS, VERIFICATION_STATUS_OPTIONS } from '../../../constants/index.js';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import { InviteStatusBadge } from '../../../components/common/StatusBadge.jsx';
import {
  FieldLabel,
  SelectField,
  TextareaField,
  TextInputField,
} from '../../../components/ui/FormField.jsx';
import ParentField from './ParentField.jsx';

export default function FullPersonFields({
  form,
  setForm,
  mode,
  targetPerson,
  otherPeople,
  fatherOptions,
  motherOptions,
  onFatherNameInput,
  onMotherNameInput,
  onToggleSpouse,
  error,
}) {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextInputField
          className="sm:col-span-2"
          label="Full Name *"
          required
          value={form.fullName}
          onChange={(v) => setForm({ ...form, fullName: v })}
          placeholder="Enter full name (or Unknown Ancestor)"
        />

        <SelectField
          label="Gender"
          value={form.gender}
          onChange={(v) => setForm({ ...form, gender: v })}
          options={GENDER_OPTIONS}
        />

        <SelectField
          label="Verification Status"
          value={form.status}
          onChange={(v) => setForm({ ...form, status: v })}
          options={VERIFICATION_STATUS_OPTIONS}
        />

        {/* Dedicated Father's Name & Mother's Name fields */}
        <ParentField
          label="Father's Name"
          listId="father-suggestions"
          value={form.fatherName}
          selectedId={form.fatherId}
          options={fatherOptions}
          placeholder="Enter father's name"
          onTextChange={onFatherNameInput}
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
          onTextChange={onMotherNameInput}
          onSelectChange={(id) => {
            const picked = motherOptions.find((p) => String(p._id) === id);
            setForm((prev) => ({
              ...prev,
              motherId: id,
              motherName: picked ? picked.fullName : '',
            }));
          }}
        />

        <TextInputField
          label="Birth Date"
          value={form.birthDate}
          onChange={(v) => setForm({ ...form, birthDate: v })}
          placeholder="e.g. 1942 or 1942-08-15"
        />
        <TextInputField
          label="Death Date"
          value={form.deathDate}
          onChange={(v) => setForm({ ...form, deathDate: v })}
          placeholder="Leave blank if living"
        />
        <TextInputField
          label="Birthplace"
          value={form.birthPlace}
          onChange={(v) => setForm({ ...form, birthPlace: v })}
          placeholder="City, State"
        />
        <TextInputField
          label="Ancestral Village"
          value={form.ancestralVillage}
          onChange={(v) => setForm({ ...form, ancestralVillage: v })}
          placeholder="Village / Origin"
        />
        <TextInputField
          label="Gotra / Lineage"
          value={form.gotra}
          onChange={(v) => setForm({ ...form, gotra: v })}
          placeholder="Optional"
        />
        <TextInputField
          label="Maiden Name"
          value={form.maidenName}
          onChange={(v) => setForm({ ...form, maidenName: v })}
          placeholder="Optional"
        />
        <TextInputField
          label="Occupation"
          value={form.occupation}
          onChange={(v) => setForm({ ...form, occupation: v })}
          placeholder="Optional"
        />
        <div>
          <FieldLabel>Generation Hint</FieldLabel>
          <input
            type="number"
            value={form.generationHint}
            onChange={(e) => setForm({ ...form, generationHint: e.target.value })}
            className="mindmap-input w-full px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      {/* Member email access grant */}
      <div className="mindmap-card p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
            Member Email (Allow Login Access)
          </label>
          {mode === 'edit' && targetPerson?.hasLinkedEmail && (
            <InviteStatusBadge status={targetPerson.inviteStatus} tracked />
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
          className="mindmap-input w-full px-3.5 py-2 text-sm"
        />
        {form.linkedEmail.trim() ? (
          <label className="flex items-start gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.sendInvite}
              onChange={(e) => setForm({ ...form, sendInvite: e.target.checked })}
              className="mt-0.5 accent-[var(--accent-amber)]"
            />
            <span className="text-xs text-[var(--text-secondary)]">
              Send an invitation email so they can log in with this address and view the tree from their perspective.
            </span>
          </label>
        ) : (
          <p className="text-[11px] text-[var(--text-muted)]">
            Add this relative&apos;s email so they can sign in and view the shared family tree.
          </p>
        )}
      </div>

      {/* Spouse Link Selector */}
      {otherPeople.length > 0 && (
        <div className="pt-1">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Spouse(s)
          </div>
          <div className="max-h-28 overflow-y-auto bg-[var(--bg-surface)] rounded-sm border border-[var(--border-primary)] p-2 flex flex-wrap gap-1.5">
            {otherPeople.map((p) => {
              const active = form.spouseIds.includes(String(p._id));
              return (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => onToggleSpouse(String(p._id))}
                  className={`px-2.5 py-1 rounded-sm text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-pending-bg)] text-[var(--accent-amber)] border border-[var(--accent-pending-border)]'
                      : 'bg-[var(--input-bg)] text-[var(--text-body)] border border-[var(--border-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p.fullName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <TextareaField
        label="Notes & Oral History"
        rows={3}
        value={form.notes}
        onChange={(v) => setForm({ ...form, notes: v })}
        placeholder="Stories, migrations, context…"
      />

      <TextareaField
        label="Sources (one per line)"
        rows={2}
        value={form.sourcesText}
        onChange={(v) => setForm({ ...form, sourcesText: v })}
        placeholder={'e.g. 1951 census record\nInterview with grandmother (2024)'}
      />

      <AlertBanner variant="error">{error}</AlertBanner>
    </div>
  );
}
