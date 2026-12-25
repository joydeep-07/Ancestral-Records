import { useEffect, useState } from 'react';
import { Save, Users } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal.jsx';
import Loading from '../../../components/common/Loading.jsx';
import {
  buildInitialForm,
  buildParentPayload,
  buildPersonPayload,
  getEmptyForm,
  getPersonFormHeading,
} from '../utils/personFormHelpers.js';
import ParentModeFields from './ParentModeFields.jsx';
import FullPersonFields from './FullPersonFields.jsx';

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
    setForm(buildInitialForm({ mode, targetPerson, people }));
  }, [open, mode, targetPerson, people]);

  if (!open) return null;

  const isParentMode = mode === 'parent' && Boolean(targetPerson);
  const heading = getPersonFormHeading(mode, targetPerson, isParentMode);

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

    if (isParentMode) {
      if (!form.fatherName.trim() && !form.motherName.trim()) {
        setError("Please enter at least a father's name or a mother's name.");
        return;
      }
      setBusy(true);
      try {
        await onSave(buildParentPayload(form), targetPerson._id);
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
      const payload = buildPersonPayload(form, mode, targetPerson);
      await onSave(payload, mode === 'edit' ? targetPerson._id : null);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      asForm
      onSubmit={handleSubmit}
      flexColumn
      maxWidthClass={isParentMode ? 'max-w-lg' : 'max-w-2xl'}
      title={heading}
      icon={isParentMode ? Users : undefined}
    >
      {isParentMode ? (
        <ParentModeFields
          form={form}
          setForm={setForm}
          fatherOptions={fatherOptions}
          motherOptions={motherOptions}
          onFatherNameInput={handleFatherNameInput}
          onMotherNameInput={handleMotherNameInput}
          error={error}
        />
      ) : (
        <FullPersonFields
          form={form}
          setForm={setForm}
          mode={mode}
          targetPerson={targetPerson}
          otherPeople={otherPeople}
          fatherOptions={fatherOptions}
          motherOptions={motherOptions}
          onFatherNameInput={handleFatherNameInput}
          onMotherNameInput={handleMotherNameInput}
          onToggleSpouse={toggleSpouse}
          error={error}
        />
      )}

      <div className="px-6 py-4 bg-[var(--bg-surface)] border-t border-[var(--border-secondary)] flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-sm border border-[var(--border-primary)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="mindmap-btn-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-sm text-xs font-medium cursor-pointer"
        >
          {busy ? (
            <Loading variant="button" label="Saving…" />
          ) : (
            <>
              <Save className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
              {isParentMode
                ? 'Save Parents'
                : mode === 'edit'
                  ? 'Save Changes'
                  : 'Create Record'}
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
