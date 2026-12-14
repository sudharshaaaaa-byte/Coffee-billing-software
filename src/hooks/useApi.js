import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// GET a path and track loading/error. Pass null to skip. reload() refetches.
// Keeps the previous data while a new request is in flight, so screens don't flash empty.
export function useApi(path) {
  const [nonce, setNonce] = useState(0);
  const key = path ? `${path}#${nonce}` : null;
  const [state, setState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (!key) return undefined;
    const ctrl = new AbortController();
    api(path, { signal: ctrl.signal })
      .then((data) => setState({ key, data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState((s) => ({ key, data: s.data, error }));
      });
    return () => ctrl.abort();
  }, [key, path]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })), []);
  return { data: state.data, error: state.key === key ? state.error : null, loading: Boolean(key) && state.key !== key, reload, setData };
}
