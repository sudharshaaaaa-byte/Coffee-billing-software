import { SettingsContext } from './settings.js';
import { useApi } from '../hooks/useApi.js';

// Shop settings, loaded once after sign-in and shared (tax rate, receipt details, shop name).
export function SettingsProvider({ children }) {
  const { data, loading, error, reload, setData } = useApi('/settings');
  return <SettingsContext.Provider value={{ settings: data, loading, error, reload, setSettings: setData }}>{children}</SettingsContext.Provider>;
}
