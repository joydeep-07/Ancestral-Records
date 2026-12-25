import { useEffect, useRef, useState } from 'react';
import { Mail, ArrowRight, RotateCcw, ShieldCheck, TreePine, ArrowLeft } from 'lucide-react';
import { api } from '../lib/api.js';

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
    <div className="min-h-screen archival-canvas-bg flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#1f4037] text-[#faf7f2] shadow-md mb-4 border border-[#9a6b2f]/40">
            <TreePine className="w-7 h-7" />
          </div>
          <h1 className="font-display text-4xl font-semibold text-[#1f4037] tracking-tight">
            Family Tree &amp; Ancestry
          </h1>
          <p className="text-sm text-[#5c6670] mt-2 max-w-xs mx-auto">
            A living, private archive of your lineage. Passwordless sign-in via your email.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#e6ddd0] shadow-sm p-6 sm:p-8">
          {step === 'email' ? (
            <form onSubmit={handleRequestOtp} className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1f2933]">
                  Sign in with Email
                </h2>
                <p className="text-xs text-[#5c6670] mt-1">
                  We will send a 6-digit one-time code to verify your identity. The very first member becomes the archive admin.
                </p>
              </div>

              <div>
                <label htmlFor="otp-email" className="block text-xs font-medium uppercase tracking-wider text-[#5c6670] mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9a6b2f] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="otp-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/50 text-sm text-[#1f2933] focus:outline-none focus:ring-2 focus:ring-[#1f4037]/25 focus:border-[#1f4037] transition"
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
                className="w-full inline-flex items-center justify-center gap-2 bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-60 text-[#faf7f2] font-medium text-sm py-2.5 px-4 rounded-xl transition cursor-pointer"
              >
                {busy ? 'Sending code…' : 'Send 6-Digit Code'}
                {!busy && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#1f2933]">
                    Enter Verification Code
                  </h2>
                  <p className="text-xs text-[#5c6670] mt-1">
                    Sent to <span className="font-medium text-[#1f4037]">{email}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError('');
                    setInfo('');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#9a6b2f] hover:text-[#1f4037] font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change
                </button>
              </div>

              {info && (
                <div className="text-xs text-[#1f4037] bg-[#e9f0ed] border border-[#1f4037]/20 rounded-xl px-3.5 py-2.5">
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
                    className="w-11 sm:w-12 h-13 text-center text-xl font-semibold rounded-xl border border-[#d8cdbc] bg-[#faf7f2]/70 text-[#1f4037] focus:outline-none focus:ring-2 focus:ring-[#1f4037]/30 focus:border-[#1f4037] transition"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-[#5c6670]">
                <span>
                  {expiry > 0 ? `Expires in ${formatTimer(expiry)}` : 'Code expired'}
                </span>
                <button
                  type="button"
                  disabled={cooldown > 0 || busy}
                  onClick={() => handleRequestOtp()}
                  className="inline-flex items-center gap-1 font-medium text-[#9a6b2f] hover:text-[#1f4037] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
                </button>
              </div>

              {error && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={busy || digits.join('').length < OTP_LENGTH}
                onClick={() => submitCode()}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#1f4037] hover:bg-[#2d5a4e] disabled:opacity-60 text-[#faf7f2] font-medium text-sm py-2.5 px-4 rounded-xl transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                {busy ? 'Verifying…' : 'Verify & Enter Archive'}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-[11px] text-[#5c6670] mt-6">
          No passwords stored. OTP codes are hashed and auto-cleaned after 10 minutes.
        </p>
      </div>
    </div>
  );
}
