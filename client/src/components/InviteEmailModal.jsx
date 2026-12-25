import { useEffect, useState } from 'react';
import { Mail, X, Send, Unlink } from 'lucide-react';
import { api } from '../lib/api.js';

export default function InviteEmailModal({ open, person, people = [], onClose, onUpdated }) {
  const [selectedId, setSelectedId] = useState('');
  const [email, setEmail] = useState('');
  const [sendInvite, setSendInvite] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isVisible = Boolean(open || person);
  const activePerson =
    person || people.find((p) => String(p._id) === String(selectedId)) || null;

  useEffect(() => {
    if (!isVisible) return;
    setError('');
    setNotice('');
    setSendInvite(true);
    if (person) {
      setSelectedId(String(person._id));
      setEmail(person.emailMasked ? '' : person.linkedEmail || '');
    } else {
      const firstUnlinked = people.find((p) => !p.hasLinkedEmail) || people[0];
      const nextId = firstUnlinked ? String(firstUnlinked._id) : '';
      setSelectedId(nextId);
      setEmail(firstUnlinked && !firstUnlinked.emailMasked ? firstUnlinked.linkedEmail || '' : '');
    }
  }, [isVisible, person, people]);

  if (!isVisible) return null;

  function handleSelectPerson(id) {
    setSelectedId(id);
    const picked = people.find((p) => String(p._id) === id);
    setEmail(picked && !picked.emailMasked ? picked.linkedEmail || '' : '');
    setError('');
    setNotice('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!activePerson) {
      setError('Please select a family member first.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await api.inviteEmail(activePerson._id, {
        email: email.trim().toLowerCase(),
        sendInvite,
      });
      await onUpdated(data.person);
      setNotice(data.message || 'Email saved.');
      if (data.emailDelivered || !sendInvite) {
        setTimeout(() => onClose(), 850);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlink() {
    if (!activePerson) return;
    setBusy(true);
    setError('');
    try {
      const data = await api.inviteEmail(activePerson._id, { email: '', sendInvite: false });
      await onUpdated(data.person);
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
        className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-[#e6ddd0] shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#faf7f2] border-b border-[#e6ddd0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#9a6b2f]" />
            <h2 className="font-display text-xl font-semibold text-[#1f4037]">
              Link &amp; Invite Relative
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-[#e6ddd0]/50 flex items-center justify-center text-[#5c6670] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!person && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                Select Family Member
              </label>
              {people.length === 0 ? (
                <p className="text-xs text-[#5c6670] bg-[#faf7f2] rounded-xl p-3 border border-[#e6ddd0]">
                  Add a family member first before linking an email.
                </p>
              ) : (
                <select
                  value={selectedId}
                  onChange={(e) => handleSelectPerson(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                >
                  {people.map((p) => (
                    <option key={p._id} value={String(p._id)}>
                      {p.fullName}
                      {p.hasLinkedEmail ? ` (${p.inviteStatus})` : ' — unlinked'}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {activePerson && (
            <>
              <p className="text-xs text-[#5c6670] leading-relaxed">
                Attach an email to <strong className="text-[#1f2933]">{activePerson.fullName}</strong>. When they sign in with that exact email via OTP, they will automatically see the full family tree and all relationships calculated from their perspective.
              </p>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1">
                  Relative&apos;s Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={activePerson.emailMasked ? activePerson.linkedEmail : 'relative@example.com'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037]"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendInvite}
                  onChange={(e) => setSendInvite(e.target.checked)}
                  className="mt-0.5 accent-[#1f4037] w-4 h-4"
                />
                <span className="text-xs text-[#334155]">
                  Send an invitation email via Nodemailer SMTP explaining how to sign in.
                </span>
              </label>
            </>
          )}

          {notice && (
            <div className="text-xs text-[#1f4037] bg-[#e9f0ed] border border-[#1f4037]/20 rounded-xl px-3.5 py-2.5">
              {notice}
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#faf7f2] border-t border-[#e6ddd0] flex items-center justify-between gap-2">
          {activePerson?.hasLinkedEmail ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleUnlink}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:bg-red-50 px-3 py-2 rounded-xl cursor-pointer"
            >
              <Unlink className="w-3.5 h-3.5" /> Unlink
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-[#d8cdbc] text-xs font-medium text-[#5c6670] hover:bg-white cursor-pointer"
            >
              Cancel
            </button>
            {activePerson && (
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-60 text-[#faf7f2] text-xs font-medium cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {busy ? 'Saving…' : sendInvite ? 'Link & Send Invite' : 'Link Email'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
