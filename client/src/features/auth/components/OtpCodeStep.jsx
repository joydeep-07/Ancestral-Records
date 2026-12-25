import { RotateCcw, ShieldCheck, ArrowLeft } from 'lucide-react';
import { OTP_LENGTH } from '../../../constants/index.js';
import { formatTimer } from '../../../utils/person.js';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import Loading from '../../../components/common/Loading.jsx';

export default function OtpCodeStep({
  email,
  digits,
  inputRefs,
  info,
  error,
  busy,
  expiry,
  cooldown,
  onChangeEmail,
  onDigitChange,
  onKeyDown,
  onPaste,
  onResend,
  onVerify,
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            Enter Verification Code
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Sent to <span className="font-medium text-[var(--accent-amber)]">{email}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onChangeEmail}
          className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium cursor-pointer transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Change
        </button>
      </div>

      <AlertBanner variant="info">{info}</AlertBanner>

      <div className="flex justify-between gap-2 sm:gap-2.5" onPaste={onPaste}>
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={digit}
            aria-label={`Digit ${idx + 1}`}
            onChange={(e) => onDigitChange(idx, e.target.value)}
            onKeyDown={(e) => onKeyDown(idx, e)}
            className="mindmap-input w-11 sm:w-12 h-13 text-center text-xl font-semibold text-[var(--text-primary)]"
          />
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>{expiry > 0 ? `Expires in ${formatTimer(expiry)}` : 'Code expired'}</span>
        <button
          type="button"
          disabled={cooldown > 0 || busy}
          onClick={onResend}
          className="inline-flex items-center gap-1 font-medium text-[var(--accent-relation)] hover:text-[var(--accent-amber)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
        </button>
      </div>

      <AlertBanner variant="error">{error}</AlertBanner>

      <button
        type="button"
        disabled={busy || digits.join('').length < OTP_LENGTH}
        onClick={onVerify}
        className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-2.5 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
      >
        {busy ? (
          <Loading variant="button" label="Verifying…" />
        ) : (
          <>
            <ShieldCheck className="w-4 h-4 text-[var(--accent-amber)]" />
            Verify &amp; Enter Archive
          </>
        )}
      </button>
    </div>
  );
}
