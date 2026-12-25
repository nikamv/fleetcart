import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { ClipboardList, CreditCard, FolderTree, LayoutDashboard, LogOut, Menu, Settings, UtensilsCrossed, UserRound, Wallet } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';

const NAV = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Categories', path: '/categories', icon: FolderTree },
  { label: 'Products', path: '/products', icon: UtensilsCrossed },
  { label: 'Customers', path: '/customers', icon: UserRound },
  { label: 'Orders', path: '/orders', icon: ClipboardList },
  { label: 'Payments', path: '/payments', icon: CreditCard },
  { label: 'Wallet', path: '/wallet', icon: Wallet },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { user, kitchens, activeKitchen, switchKitchen, logout } = useAuth();
  const title = NAV.find((i) => i.path === pathname)?.label ?? 'Branch';

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-brand-600 text-white' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
    }`;

  return (
    <div className="flex h-screen overflow-hidden">
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-[#050811] p-4 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-1 px-3 text-xl font-bold tracking-wide text-white">
          FLEET<span className="text-brand-500">CART</span>
        </div>
        <div className="mb-6 px-3 text-xs text-slate-400">
          Branch Portal {activeKitchen ? `· ${activeKitchen.name}` : ''}
        </div>
        <nav className="flex-1 space-y-1">
          {NAV.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={link} onClick={() => setOpen(false)}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className={`${link({ isActive: false })} w-full`}>
          <LogOut size={18} /> Logout
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-surface px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded p-2 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <h1 className="text-lg font-semibold">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            {kitchens.length > 1 && (
              <select
                value={activeKitchen?.id ?? ''}
                onChange={(e) => switchKitchen(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm"
              >
                {kitchens.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </select>
            )}
            <span className="text-sm text-slate-600">{user?.fullName ?? user?.email}</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
