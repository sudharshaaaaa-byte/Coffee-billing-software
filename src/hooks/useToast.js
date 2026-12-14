import { useCallback, useEffect, useState } from 'react';

export function useToast(ms = 2800) {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), ms);
    return () => clearTimeout(t);
  }, [toast, ms]);
  const show = useCallback((message, tone = 'neutral') => setToast({ message, tone, id: Date.now() }), []);
  return { toast, show };
}
