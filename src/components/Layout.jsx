import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../lib/nav.js';

// Foundation shell; the full sidebar, top bar and mobile navigation are built in Phase 1.
export default function Layout() {
  const { pathname } = useLocation();
  const current = NAV_ITEMS.find((n) => n.to === pathname) ?? NAV_ITEMS[0];
  return (
    <div className="flex h-full">
      <aside className="w-56 shrink-0 border-r border-cream-200 bg-white p-4">
        <div className="mb-6 text-lg font-bold text-roast-900">CoffeeShop POS</div>
        <nav className="space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  isActive ? 'bg-brand-50 font-medium text-brand-700' : 'text-roast-500 hover:bg-cream-100'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-auto p-6">
        <h1 className="mb-4 text-xl font-semibold">{current.label}</h1>
        <Outlet />
      </main>
    </div>
  );
}
