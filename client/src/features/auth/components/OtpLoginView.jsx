import { useEffect, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { authService } from '../../../services/index.js';
import AlertBanner from '../../../components/common/AlertBanner.jsx';
import Loading from '../../../components/common/Loading.jsx';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import GoogleSignInButton, {
  ENV_GOOGLE_CLIENT_ID,
  isValidGoogleClientId,
} from './GoogleSignInButton.jsx';

export default function OtpLoginView({ onVerified }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [googleClientId, setGoogleClientId] = useState(ENV_GOOGLE_CLIENT_ID);
  const [checkingConfig, setCheckingConfig] = useState(!ENV_GOOGLE_CLIENT_ID);

  useEffect(() => {
    if (ENV_GOOGLE_CLIENT_ID) return undefined;
    let active = true;
    authService
      .getConfig()
      .then((cfg) => {
        if (active && cfg?.googleEnabled && isValidGoogleClientId(cfg.googleClientId)) {
          setGoogleClientId(cfg.googleClientId);
        }
      })
      .catch(() => {
        // Leave unconfigured so clicking the button explains how to finish setup
      })
      .finally(() => {
        if (active) setCheckingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleGoogleCredential(credential) {
    setBusy(true);
    setError('');
    try {
      const data = await authService.signInWithGoogle(credential);
      onVerified(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleUnconfiguredClick() {
    setError(
      'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID to server/.env or VITE_GOOGLE_CLIENT_ID to client/.env.local, then restart.'
    );
  }

  return (
    <div className="min-h-screen mindmap-canvas-bg relative flex flex-col justify-center items-center px-4 py-12">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md animate-fade-slide">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Ancestral Records
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-2 mx-auto leading-relaxed">
            A living, private archive of your lineage. Sign in with your Google account.
          </p>
        </div>

        <div className="mindmap-card p-6 sm:p-8 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Sign in with Google
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Continue with an authorized family Google account to access the archive.
            </p>
          </div>

          {googleClientId ? (
            <GoogleSignInButton
              clientId={googleClientId}
              disabled={busy}
              onCredential={handleGoogleCredential}
              onError={(message) => setError(message)}
            />
          ) : (
            <button
              type="button"
              disabled={busy || checkingConfig}
              onClick={handleUnconfiguredClick}
              className="w-full mindmap-root-pill inline-flex items-center justify-center gap-2.5 text-[var(--text-primary)] font-medium text-sm py-2.5 px-4 hover:bg-[var(--pill-hover-bg)] disabled:opacity-60 transition cursor-pointer"
            >
              {checkingConfig ? (
                <Loading variant="button" label="Checking sign-in…" />
              ) : (
                <>
                  <FcGoogle className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Continue with Google</span>
                </>
              )}
            </button>
          )}

          {busy && (
            <div className="flex justify-center pt-1">
              <Loading variant="button" label="Signing in…" />
            </div>
          )}

          <AlertBanner variant="error">{error}</AlertBanner>
        </div>

        <p className="text-center text-[11px] text-[var(--text-muted)] mt-6">
          Access is restricted to authorized family Google accounts. No passwords are stored.
        </p>
      </div>
    </div>
  );
}
