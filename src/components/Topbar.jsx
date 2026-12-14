import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Menu, ChevronDown, AlertTriangle, LogOut, UserRound } from 'lucide-react';
import Logo from './Logo.jsx';
import { api } from '../lib/api.js';
import { LOW_STOCK_THRESHOLD } from '../lib/inventory.js';
import { useAuth } from '../context/auth.js';

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function useOutsideClose(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const h = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, setOpen]);
  return ref;
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState(null);
  const [error, setError] = useState(null);
  const ref = useOutsideClose(open, setOpen);

  // Inventory alerts, refreshed every 2 minutes and whenever the panel opens.
  useEffect(() => {
    let alive = true;
    const load = () =>
      api('/products')
        .then((products) => {
          if (!alive) return;
          setError(null);
          setAlerts(
            products
              .filter((p) => !p.availability || p.stockQuantity <= LOW_STOCK_THRESHOLD)
              .map((p) => ({ id: p._id, text: !p.availability ? `${p.name} is switched off` : p.stockQuantity <= 0 ? `${p.name} is out of stock` : `${p.name} is low (${p.stockQuantity} left)` })),
          );
        })
        .catch((e) => alive && setError(e.message));
    load();
    const t = setInterval(load, 120_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-lg p-2 text-roast-500 hover:bg-cream-100" aria-label="Notifications">
        <Bell size={19} />
        {alerts?.length > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-600 ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-cream-200 bg-white p-2 shadow-lg">
          <p className="px-2 py-1.5 text-xs font-semibold text-roast-400 uppercase">Inventory alerts</p>
          {error && <p className="px-2 py-3 text-sm text-red-600">{error}</p>}
          {!error && alerts?.length === 0 && <p className="px-2 py-3 text-sm text-roast-400">All products are well stocked.</p>}
          <div className="max-h-72 overflow-y-auto">
            {alerts?.map((a) => (
              <div key={a.id} className="flex items-start gap-2 rounded-lg px-2 py-2 text-sm text-roast-700">
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600" />
                {a.text}
              </div>
            ))}
          </div>
          {alerts?.length > 0 && (
            <Link to="/products" onClick={() => setOpen(false)} className="block border-t border-cream-200 px-2 pt-2 pb-1 text-xs font-medium text-brand-700 hover:underline">
              Manage products
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, setOpen);
  const initials = user.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 hover:bg-cream-100" aria-label="Account menu">
        <span className="grid size-8 place-items-center rounded-full bg-roast-700 text-xs font-semibold text-white">{initials}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-roast-900">{user.name}</span>
          <span className="block text-xs text-roast-400 capitalize">{user.role}</span>
        </span>
        <ChevronDown size={15} className="hidden text-roast-400 sm:block" />
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-cream-200 bg-white p-1.5 shadow-lg">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-roast-400">{user.email}</p>
          </div>
          <Link to="/settings#profile" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-roast-700 hover:bg-cream-100">
            <UserRound size={15} /> My profile
          </Link>
          <button onClick={() => logout()} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-700 hover:bg-red-50">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ title, onMenu }) {
  const now = useClock();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-cream-200 bg-white/95 px-4 backdrop-blur lg:px-6">
      <button onClick={onMenu} className="rounded-lg p-2 text-roast-500 hover:bg-cream-100 lg:hidden" aria-label="Open menu">
        <Menu size={20} />
      </button>
      <div className="lg:hidden">
        <Logo compact />
      </div>
      <h1 className="truncate text-lg font-semibold tracking-tight text-roast-900">{title}</h1>

      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        <div className="hidden text-right leading-tight md:block">
          <p className="text-sm font-medium text-roast-700 tabular-nums">{now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
          <p className="text-xs text-roast-400">{now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <span className="hidden h-8 w-px bg-cream-200 md:block" />
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}
