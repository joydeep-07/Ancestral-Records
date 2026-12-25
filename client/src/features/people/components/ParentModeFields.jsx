import { VERIFICATION_STATUS_OPTIONS } from '../../../constants/index.js';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import { SelectField, TextInputField } from '../../../components/ui/FormField.jsx';
import ParentField from './ParentField.jsx';

export default function ParentModeFields({
  form,
  setForm,
  fatherOptions,
  motherOptions,
  onFatherNameInput,
  onMotherNameInput,
  error,
}) {
  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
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
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <TextInputField
          label="Ancestral Village"
          value={form.ancestralVillage}
          onChange={(v) => setForm({ ...form, ancestralVillage: v })}
          placeholder="Optional"
        />
        <TextInputField
          label="Gotra / Lineage"
          value={form.gotra}
          onChange={(v) => setForm({ ...form, gotra: v })}
          placeholder="Optional"
        />
      </div>

      <SelectField
        label="Verification Status"
        value={form.status}
        onChange={(v) => setForm({ ...form, status: v })}
        options={VERIFICATION_STATUS_OPTIONS}
      />

      <AlertBanner variant="error">{error}</AlertBanner>
    </div>
  );
}
