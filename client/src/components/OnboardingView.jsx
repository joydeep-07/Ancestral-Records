import { useState } from 'react';
import { UserCheck, TreePine, LogOut } from 'lucide-react';
import { api } from '../lib/api.js';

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
    <div className="min-h-screen archival-canvas-bg flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1f4037] text-[#faf7f2] flex items-center justify-center">
              <TreePine className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#1f4037] leading-tight">
                Create Your Profile
              </h1>
              <p className="text-xs text-[#5c6670]">
                Signed in as <span className="font-medium text-[#1f2933]">{user.email}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs text-[#5c6670] hover:text-[#1f4037] px-3 py-1.5 rounded-lg border border-[#e6ddd0] bg-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-[#e6ddd0] shadow-sm p-6 sm:p-8 space-y-5"
        >
          <p className="text-sm text-[#5c6670] leading-relaxed">
            No existing node is linked to your email yet. Create your starting profile below — it will become your <span className="font-semibold text-[#1f4037]">“You”</span> anchor node, and every relationship in the tree will be calculated from your perspective.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              >
                <option value="Unknown">Prefer not to say / Unknown</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Father&apos;s Name
              </label>
              <input
                type="text"
                value={form.fatherName}
                onChange={(e) => setForm({ ...form, fatherName: e.target.value })}
                placeholder="Enter father's name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Mother&apos;s Name
              </label>
              <input
                type="text"
                value={form.motherName}
                onChange={(e) => setForm({ ...form, motherName: e.target.value })}
                placeholder="Enter mother's name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Birth Date
              </label>
              <input
                type="text"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                placeholder="e.g. 1995-04-12 or 1995"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Birthplace
              </label>
              <input
                type="text"
                value={form.birthPlace}
                onChange={(e) => setForm({ ...form, birthPlace: e.target.value })}
                placeholder="City, Region"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Ancestral Village
              </label>
              <input
                type="text"
                value={form.ancestralVillage}
                onChange={(e) => setForm({ ...form, ancestralVillage: e.target.value })}
                placeholder="Original village or hometown"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Gotra / Lineage
              </label>
              <input
                type="text"
                value={form.gotra}
                onChange={(e) => setForm({ ...form, gotra: e.target.value })}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Occupation
              </label>
              <input
                type="text"
                value={form.occupation}
                onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                placeholder="Optional"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1">
                Notes
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Any family context, stories, or heritage notes…"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
              />
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-60 text-[#faf7f2] font-medium text-sm py-3 px-4 rounded-xl transition cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            {busy ? 'Creating your profile…' : 'Create Profile & Open Family Tree'}
          </button>
        </form>
      </div>
    </div>
  );
}
