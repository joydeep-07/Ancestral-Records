import { useEffect, useRef, useState } from 'react';
import { Mail, ArrowRight, RotateCcw, ShieldCheck, TreePine, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api.js';
import ThemeToggle from './ThemeToggle.jsx';

const OTP_LENGTH = 6;

export default function OtpLoginView({ onVerified }) {
  const [step, setStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [expiry, setExpiry] = useState(0);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  useEffect(() => {
    if (expiry <= 0) return undefined;
    const t = setInterval(() => setExpiry((e) => Math.max(0, e - 1)), 1000);
    return () => clearInterval(t);
  }, [expiry]);

  useEffect(() => {
    if (step === 'code') {
      inputRefs.current[0]?.focus();
    }
  }, [step]);

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  async function handleRequestOtp(e) {
    if (e) e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    setError('');
    setInfo('');
    try {
      const data = await api.requestOtp(cleaned);
      setEmail(cleaned);
      setDigits(Array(OTP_LENGTH).fill(''));
      setStep('code');
      setCooldown(data.cooldownSeconds || 45);
      setExpiry(data.expiresInSeconds || 600);
      setInfo(data.message || 'Verification code sent.');
    } catch (err) {
      if (err.data?.retryAfterSeconds) {
        setCooldown(err.data.retryAfterSeconds);
      }
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(codeOverride) {
    const code = codeOverride ?? digits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await api.verifyOtp(email, code);
      onVerified(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleDigitChange(index, rawValue) {
    const onlyDigits = rawValue.replace(/\D/g, '');
    if (!onlyDigits) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle paste / multi-character entry into a single box
    if (onlyDigits.length > 1) {
      const next = Array(OTP_LENGTH).fill('');
      for (let i = 0; i < Math.min(onlyDigits.length, OTP_LENGTH); i++) {
        next[i] = onlyDigits[i];
      }
      setDigits(next);
      const focusIdx = Math.min(onlyDigits.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (onlyDigits.length >= OTP_LENGTH) {
        submitCode(next.join(''));
      }
      return;
    }

    const next = [...digits];
    next[index] = onlyDigits;
    setDigits(next);
    setError('');
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    } else if (next.every((d) => d !== '')) {
      submitCode(next.join(''));
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    const focusIdx = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
    if (pasted.length === OTP_LENGTH) {
      submitCode(next.join(''));
    }
  }

  return (
    <div className="min-h-screen mindmap-canvas-bg relative flex flex-col justify-center items-center px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md animate-fade-slide">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-sm mindmap-root-pill text-[var(--accent-amber)] mb-4 shadow-[var(--shadow-root-glow)]">
            <TreePine className="w-6 h-6" />
          </div>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Family Tree &amp; Ancestry
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-2 max-w-xs mx-auto leading-relaxed">
            A living, private archive of your lineage. Passwordless sign-in via your email.
          </p>
        </div>

        <div className="mindmap-card p-6 sm:p-8">
          {step === 'email' ? (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                  Sign in with Email
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  We will send a 6-digit one-time code to verify your identity. The very first member becomes the archive admin.
                </p>
              </div>

              <div>
                <label htmlFor="otp-email" className="block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Email Address
                </label>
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

              {error && (
                <div className="text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-2.5 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
              >
                {busy ? 'Sending code…' : 'Send 6-Digit Code'}
                {!busy && <ArrowRight className="w-4 h-4 text-[var(--accent-amber)]" />}
              </button>
            </form>
          ) : (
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
                  onClick={() => {
                    setStep('email');
                    setError('');
                    setInfo('');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium cursor-pointer transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change
                </button>
              </div>

              {info && (
                <div className="text-xs text-[var(--accent-verified)] bg-[var(--accent-verified-bg)] border border-[var(--accent-verified-border)] rounded-sm px-3.5 py-2.5">
                  {info}
                </div>
              )}

              <div className="flex justify-between gap-2 sm:gap-2.5" onPaste={handlePaste}>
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
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    className="mindmap-input w-11 sm:w-12 h-13 text-center text-xl font-semibold text-[var(--text-primary)]"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  {expiry > 0 ? `Expires in ${formatTimer(expiry)}` : 'Code expired'}
                </span>
                <button
                  type="button"
                  disabled={cooldown > 0 || busy}
                  onClick={() => handleRequestOtp()}
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent-relation)] hover:text-[var(--accent-amber)] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>

              {error && (
                <div className="text-xs text-[var(--accent-danger)] bg-[var(--accent-danger-bg)] border border-[var(--accent-danger-border)] rounded-sm px-3.5 py-2.5">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={busy || digits.join('').length < OTP_LENGTH}
                onClick={() => submitCode()}
                className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2 text-[var(--text-primary)] font-medium text-sm py-2.5 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-50 transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--accent-amber)]" />
                {busy ? 'Verifying…' : 'Verify & Enter Archive'}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-[var(--text-muted)] mt-6">
          No passwords stored. OTP codes are hashed and auto-cleaned after 10 minutes.
        </p>
      </div>
    </div>
  );
}
