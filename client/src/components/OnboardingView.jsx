import { useState } from 'react';
import { UserCheck, TreePine, LogOut } from 'lucide-react';
import { api } from '../lib/api.js';
import ThemeToggle from './ThemeToggle.jsx';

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

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api.completeOnboarding(form);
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
                Signed in as <span className="font-medium text-[var(--text-primary)]">{user.email}</span>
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

        <form
          onSubmit={handleSubmit}
          className="mindmap-card p-6 sm:p-8 space-y-5"
        >
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            No existing node is linked to your email yet. Create your starting profile below — it will become your <span className="font-semibold text-[var(--accent-amber)]">“You”</span> anchor node, and every relationship in the tree will be calculated from your perspective.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Enter your full name"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              >
                <option value="Unknown">Prefer not to say / Unknown</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Father&apos;s Name
              </label>
              <input
                type="text"
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                placeholder="Enter father's name"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Mother&apos;s Name
              </label>
              <input
                type="text"
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                placeholder="Enter mother's name"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Birth Date
              </label>
              <input
                type="text"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                placeholder="e.g. 1995-04-12 or 1995"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Birthplace
              </label>
              <input
                type="text"
                value={form.birthPlace}
                onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                placeholder="City, Region"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Ancestral Village
              </label>
              <input
                type="text"
                value={form.ancestralVillage}
                onChange={(e) => setForm({ ...form, ancestralVillage: e.target.value })}
                placeholder="Original village or hometown"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Gotra / Lineage
              </label>
              <input
                type="text"
                value={form.gotra}
                onChange={(e) => setForm({ ...form, gotra: e.target.value })}
                placeholder="Optional"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Occupation
              </label>
              <input
                type="text"
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                placeholder="Optional"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Notes
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any family context, stories, or heritage notes…"
                className="mindmap-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {error && (
            <div className="text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-3 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-[var(--accent-amber)]" />
            {busy ? 'Creating your profile…' : 'Create Profile & Open Family Tree'}
          </button>
        </form>
      </div>
    </div>
  );
}
