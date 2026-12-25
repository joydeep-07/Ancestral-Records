import { useCallback, useState } from 'react';

export function useToast(durationMs = 3600) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback(
    (message, type = 'success') => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, durationMs);
    },
    [durationMs]
  );

  return { toast, showToast };
}
