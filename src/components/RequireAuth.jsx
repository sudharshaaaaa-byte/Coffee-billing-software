import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth.js';
import { SettingsProvider } from '../context/SettingsContext.jsx';
import { Loading } from './ui/States.jsx';

export default function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <Loading label="Checking your session…" className="h-full" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <SettingsProvider>{children}</SettingsProvider>;
}
