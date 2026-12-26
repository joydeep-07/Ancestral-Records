import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';

const GIS_SCRIPT_ID = 'google-identity-services-script';
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export function isValidGoogleClientId(value) {
  const cleaned = String(value || '').trim();
  return Boolean(
    cleaned &&
      !cleaned.includes('your_google_client_id') &&
      cleaned.endsWith('.apps.googleusercontent.com')
  );
}

export const ENV_GOOGLE_CLIENT_ID = isValidGoogleClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID)
  ? String(import.meta.env.VITE_GOOGLE_CLIENT_ID).trim()
  : '';

let scriptPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in the browser.'));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById(GIS_SCRIPT_ID);
    const script = existing || document.createElement('script');

    const handleLoad = () => {
      if (window.google?.accounts?.id) {
        resolve(window.google.accounts.id);
      } else {
        scriptPromise = null;
        reject(new Error('Google Sign-In failed to initialize.'));
      }
    };

    const handleError = () => {
      scriptPromise = null;
      reject(
        new Error('Unable to load Google Sign-In. Please check your connection or use email OTP.')
      );
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });

    if (!existing) {
      script.id = GIS_SCRIPT_ID;
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return scriptPromise;
}

export default function GoogleSignInButton({
  clientId = ENV_GOOGLE_CLIENT_ID,
  disabled = false,
  onCredential,
  onError,
}) {
  const containerRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const mode = useSelector((state) => state.theme.mode);
  const [ready, setReady] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  const validClientId = isValidGoogleClientId(clientId) ? String(clientId).trim() : '';

  useEffect(() => {
    if (!validClientId) return undefined;

    let cancelled = false;
    let cleanupResize = null;

    loadGoogleIdentityScript()
      .then((googleId) => {
        if (cancelled || !containerRef.current) return;

        googleId.initialize({
          client_id: validClientId,
          ux_mode: 'popup',
          callback: (response) => {
            if (response?.credential) {
              onCredentialRef.current?.(response.credential);
            } else {
              onErrorRef.current?.('Google did not return a sign-in credential.');
            }
          },
        });

        const render = () => {
          if (!containerRef.current) return;
          containerRef.current.innerHTML = '';
          const buttonWidth = Math.max(
            220,
            Math.min(400, Math.floor(containerRef.current.offsetWidth || 320))
          );

          googleId.renderButton(containerRef.current, {
            type: 'standard',
            theme: mode === 'dark' ? 'filled_black' : 'outline',
            size: 'large',
            text: 'continue_with',
            shape: 'pill',
            logo_alignment: 'left',
            width: buttonWidth,
          });
        };

        render();
        setReady(true);

        window.addEventListener('resize', render);
        cleanupResize = () => window.removeEventListener('resize', render);
      })
      .catch((err) => {
        if (!cancelled) {
          onErrorRef.current?.(err?.message || 'Unable to load Google Sign-In.');
        }
      });

    return () => {
      cancelled = true;
      if (cleanupResize) cleanupResize();
    };
  }, [validClientId, mode]);

  if (!validClientId) {
    return null;
  }

  return (
    <div
      className={`w-full flex flex-col items-center ${disabled ? 'pointer-events-none opacity-60' : ''}`}
      style={{ colorScheme: 'light' }}
      aria-busy={!ready}
    >
      <div
        ref={containerRef}
        className="w-full min-h-[44px] flex items-center justify-center bg-transparent"
      />
    </div>
  );
}
