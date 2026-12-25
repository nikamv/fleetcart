import { NavLink } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { NAV_ITEMS, LOGOUT_ITEM } from '../lib/navigation.js';

export default function Sidebar({ open, onClose }) {
  const { logout } = useAuth();
  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-brand-600 text-white' : 'text-neutral-400 hover:bg-neutral-800 hover:text-white'
    }`;
  const Logout = LOGOUT_ITEM.icon;
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-black p-4 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-6 px-3 text-xl font-bold tracking-wide text-white">
          FLEET<span className="text-brand-500">CART</span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={link} onClick={onClose}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <button onClick={logout} className={`${link({ isActive: false })} w-full`}>
          <Logout size={18} /> {LOGOUT_ITEM.label}
        </button>
      </aside>
    </>
  );
}