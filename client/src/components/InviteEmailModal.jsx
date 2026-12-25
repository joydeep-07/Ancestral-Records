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
      <div className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-md bg-[var(--bg-secondary)] rounded-sm border border-[var(--border-primary)] shadow-[var(--shadow-floating)] overflow-hidden animate-fade-slide"
      >
        <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-secondary)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-[var(--accent-amber)]" />
            <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Link &amp; Invite Relative
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!person && (
            <div>
              <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Select Family Member
              </label>
              {people.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded-sm p-3 border border-[var(--border-secondary)]">
                  Add a family member first before linking an email.
                </p>
              ) : (
                <select
                  value={selectedId}
                  onChange={(e) => handleSelectPerson(e.target.value)}
                  className="mindmap-input w-full px-3.5 py-2.5 text-sm"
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
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Attach an email to <strong className="text-[var(--text-primary)]">{activePerson.fullName}</strong>. When they sign in with that exact email via OTP, they will automatically see the full family tree and all relationships calculated from their perspective.
              </p>

              <div>
                <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Relative&apos;s Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={activePerson.emailMasked ? activePerson.linkedEmail : 'relative@example.com'}
                  className="mindmap-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={sendInvite}
                  onChange={(e) => setSendInvite(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent-amber)] w-4 h-4"
                />
                <span className="text-xs text-[var(--text-secondary)]">
                  Send an invitation email via Nodemailer SMTP explaining how to sign in.
                </span>
              </label>
            </>
          )}

          {notice && (
            <div className="text-xs text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] rounded-sm px-3.5 py-2.5">
              {notice}
            </div>
          )}

          {error && (
            <div className="text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[var(--bg-surface)] border-t border-[var(--border-secondary)] flex items-center justify-between gap-2">
          {activePerson?.hasLinkedEmail ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleUnlink}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-danger)] hover:bg-[var(--accent-danger-bg)] px-3 py-2 rounded-sm transition cursor-pointer"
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
              className="px-3.5 py-2 rounded-sm border border-[var(--border-primary)] text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition cursor-pointer"
            >
              Cancel
            </button>
            {activePerson && (
              <button
                type="submit"
                disabled={busy}
                className="mindmap-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-sm text-xs font-medium cursor-pointer"
              >
                <Send className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
                {busy ? 'Saving…' : sendInvite ? 'Link & Send Invite' : 'Link Email'}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
