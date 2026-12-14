import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { NAV_ITEMS } from '../lib/nav.js';
import Logo from './Logo.jsx';
import { useSettings } from '../context/settings.js';
import { useAuth } from '../context/auth.js';

function NavList({ onNavigate }) {
  return (
    <nav className="flex-1 space-y-0.5 px-3">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'font-medium text-roast-500 hover:bg-cream-100 hover:text-roast-900'
            }`
          }
        >
          <Icon size={18} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function ShopFooter() {
  const { settings } = useSettings();
  const { user } = useAuth();
  return (
    <div className="m-3 rounded-lg bg-cream-100 px-3 py-3 text-xs text-roast-500">
      <p className="truncate font-semibold text-roast-700">{settings?.shopName ?? '…'}</p>
      <p className="truncate">Signed in as {user?.name} · <span className="capitalize">{user?.role}</span></p>
    </div>
  );
}

export default function Sidebar({ mobileOpen, onClose }) {
  return (
    <>
      <aside className="hidden w-60 shrink-0 flex-col border-r border-cream-200 bg-white lg:flex">
        <div className="px-5 py-5">
          <Logo />
        </div>
        <NavList />
        <ShopFooter />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-roast-900/40" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between px-5 py-5">
              <Logo />
              <button onClick={onClose} className="rounded-md p-1.5 text-roast-400 hover:bg-cream-100" aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <NavList onNavigate={onClose} />
            <ShopFooter />
          </aside>
        </div>
      )}
    </>
  );
}
