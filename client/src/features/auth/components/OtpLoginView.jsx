import { useEffect, useRef, useState } from 'react';
import { TreePine } from 'lucide-react';
import { OTP_LENGTH } from '../../../constants/index.js';
import { authService } from '../../../services/index.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import OtpEmailStep from './OtpEmailStep.jsx';
import OtpCodeStep from './OtpCodeStep.jsx';

export default function OtpLoginView({ onVerified }) {
  const [step, setStep] = useState('email'); // 'email' | 'code'
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useCountdown(0);
  const [expiry, setExpiry] = useCountdown(0);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (step === 'code') {
      inputRefs.current[0]?.focus();
    }
  }, [step]);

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
      const data = await authService.requestOtp(cleaned);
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
      const data = await authService.verifyOtp(email, code);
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
            <OtpEmailStep
              email={email}
              setEmail={setEmail}
              busy={busy}
              error={error}
              onSubmit={handleRequestOtp}
            />
          ) : (
            <OtpCodeStep
              email={email}
              digits={digits}
              inputRefs={inputRefs}
              info={info}
              error={error}
              busy={busy}
              expiry={expiry}
              cooldown={cooldown}
              onChangeEmail={() => {
                setStep('email');
                setError('');
                setInfo('');
              }}
              onDigitChange={handleDigitChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onResend={() => handleRequestOtp()}
              onVerify={() => submitCode()}
            />
          )}
        </div>

        <p className="text-center text-[11px] text-[var(--text-muted)] mt-6">
          No passwords stored. OTP codes are hashed and auto-cleaned after 10 minutes.
        </p>
      </div>
    </div>
  );
}
