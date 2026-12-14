import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './auth.js';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [sessionMessage, setSessionMessage] = useState(null);

  const logout = useCallback((message = null) => {
    setToken(null);
    setUser(null);
    setSessionMessage(message);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => logout('Your session has ended. Please sign in again.'));
    if (!getToken()) return;
    api('/auth/me')
      .then(setUser)
      .catch(() => logout())
      .finally(() => setChecking(false));
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { token, user: u } = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(token);
    setSessionMessage(null);
    setUser(u);
    return u;
  }, []);

  const value = useMemo(
    () => ({ user, setUser, checking, login, logout, sessionMessage, isAdmin: user?.role === 'admin' }),
    [user, checking, login, logout, sessionMessage],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
