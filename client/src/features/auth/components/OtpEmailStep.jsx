import { Mail, ArrowRight } from 'lucide-react';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import Loading from '../../../components/common/Loading.jsx';
import { FieldLabel } from '../../../components/ui/FormField.jsx';

export default function OtpEmailStep({ email, setEmail, busy, error, onSubmit }) {
  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
          Sign in with Email
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
          We will send a 6-digit one-time code to verify your identity. The very first member becomes the archive admin.
        </p>
      </div>

      <div>
        <FieldLabel htmlFor="otp-email">Email Address</FieldLabel>
        <div className="relative">
          <Mail className="w-4 h-4 text-[var(--accent-coral)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="otp-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mindmap-input w-full pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
      </div>

      <AlertBanner variant="error">{error}</AlertBanner>

      <button
        type="submit"
        disabled={busy}
        className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-2.5 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
      >
        {busy ? (
          <Loading variant="button" label="Sending code…" />
        ) : (
          <>
            Send 6-Digit Code
            <ArrowRight className="w-4 h-4 text-[var(--accent-amber)]" />
          </>
        )}
      </button>
    </form>
  );
}
