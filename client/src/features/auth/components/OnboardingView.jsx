import { useState } from 'react';
import { UserCheck, TreePine, LogOut } from 'lucide-react';
import { ONBOARDING_GENDER_OPTIONS } from '../../../constants/index.js';
import { authService } from '../../../services/index.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import Loading from '../../../components/common/Loading.jsx';
import { SelectField, TextareaField, TextInputField } from '../../../components/ui/FormField.jsx';

export default function OnboardingView({ user, onComplete, onLogout }) {
  const [form, setForm] = useState({
    fullName: '',
    gender: 'Unknown',
    fatherName: '',
    motherName: '',
    birthDate: '',
    birthPlace: '',
    ancestralVillage: '',
    gotra: '',
    occupation: '',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const updateField = (key) => (value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await authService.completeOnboarding(form);
      onComplete(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen mindmap-canvas-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-xl animate-fade-slide">
        <div className="flex items-center justify-between mb-6 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-sm mindmap-root-pill text-[var(--accent-amber)] flex items-center justify-center shrink-0">
              <TreePine className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)] leading-tight">
                Create Your Profile
              </h1>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                Signed in as{' '}
                <span className="font-medium text-[var(--text-primary)]">{user.email}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <ThemeToggle />
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-1.5 rounded-sm border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mindmap-card p-6 sm:p-8 space-y-5">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            No existing node is linked to your email yet. Create your starting profile below — it will become your{' '}
            <span className="font-semibold text-[var(--accent-amber)]">“You”</span> anchor node, and every relationship in the tree will be calculated from your perspective.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextInputField
              className="sm:col-span-2"
              label="Full Name *"
              required
              paddingClass="px-3.5 py-2.5"
              value={form.fullName}
              onChange={updateField('fullName')}
              placeholder="Enter your full name"
            />
            <SelectField
              label="Gender"
              paddingClass="px-3.5 py-2.5"
              value={form.gender}
              onChange={updateField('gender')}
              options={ONBOARDING_GENDER_OPTIONS}
            />
            <TextInputField
              label="Father's Name"
              paddingClass="px-3.5 py-2.5"
              value={form.fatherName}
              onChange={updateField('fatherName')}
              placeholder="Enter father's name"
            />
            <TextInputField
              label="Mother's Name"
              paddingClass="px-3.5 py-2.5"
              value={form.motherName}
              onChange={updateField('motherName')}
              placeholder="Enter mother's name"
            />
            <TextInputField
              label="Birth Date"
              paddingClass="px-3.5 py-2.5"
              value={form.birthDate}
              onChange={updateField('birthDate')}
              placeholder="e.g. 1995-04-12 or 1995"
            />
            <TextInputField
              label="Birthplace"
              paddingClass="px-3.5 py-2.5"
              value={form.birthPlace}
              onChange={updateField('birthPlace')}
              placeholder="City, Region"
            />
            <TextInputField
              label="Ancestral Village"
              paddingClass="px-3.5 py-2.5"
              value={form.ancestralVillage}
              onChange={updateField('ancestralVillage')}
              placeholder="Original village or hometown"
            />
            <TextInputField
              label="Gotra / Lineage"
              paddingClass="px-3.5 py-2.5"
              value={form.gotra}
              onChange={updateField('gotra')}
              placeholder="Optional"
            />
            <TextInputField
              label="Occupation"
              paddingClass="px-3.5 py-2.5"
              value={form.occupation}
              onChange={updateField('occupation')}
              placeholder="Optional"
            />
            <TextareaField
              className="sm:col-span-2"
              label="Notes"
              rows={3}
              paddingClass="px-3.5 py-2.5"
              value={form.notes}
              onChange={updateField('notes')}
              placeholder="Any family context, stories, or heritage notes…"
            />
          </div>

          <AlertBanner variant="error">{error}</AlertBanner>

          <button
            type="submit"
            disabled={busy}
            className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-3 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? (
              <Loading variant="button" label="Creating your profile…" />
            ) : (
              <>
                <UserCheck className="w-4 h-4 text-[var(--accent-amber)]" />
                Create Profile &amp; Open Family Tree
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
