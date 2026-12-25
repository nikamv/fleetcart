import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronDown, LogOut, Menu, Settings } from 'lucide-react';
import { useAuth } from '../lib/auth.jsx';
import { api } from '../lib/api.js';
import { dateTime } from '../lib/format.js';
import Dropdown from './Dropdown.jsx';

export default function Header({ title, onMenuClick }) {
  const { user, logout } = useAuth();
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/owner/dashboard').then((r) => r.data.data) });
  const activity = dash.data?.recentActivity ?? [];
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-surface px-4 lg:px-8">
      <div className="flex items-center gap-3">
        <button className="rounded p-2 hover:bg-slate-100 lg:hidden" onClick={onMenuClick} aria-label="Open menu">
          <Menu size={20} />
        </button>
        <span className="hidden text-lg font-bold sm:inline">FLEET<span className="text-brand-500">CART</span></span>
        <span className="hidden text-slate-300 sm:inline">/</span>
        <h1 className="text-lg font-semibold">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <Dropdown
          width="w-80"
          button={<button className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Notifications"><Bell size={20} /></button>}
        >
          <p className="px-2 py-1 text-xs font-semibold uppercase text-slate-500">Recent activity</p>
          {activity.length === 0 && <p className="px-2 py-3 text-sm text-slate-500">No activity yet.</p>}
          {activity.slice(0, 6).map((a) => (
            <div key={a.id} className="rounded px-2 py-2 text-sm hover:bg-slate-100">
              <span className="font-medium">{a.action.toLowerCase()}</span> {a.entityType}{a.name ? ` "${a.name}"` : ''}
              <div className="text-xs text-slate-500">{dateTime(a.createdAt)}</div>
            </div>
          ))}
        </Dropdown>
        <Dropdown
          button={
            <button className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/20 text-sm font-semibold text-brand-500">
                {(user?.email ?? 'O')[0].toUpperCase()}
              </span>
              <span className="hidden text-sm sm:inline">{user?.fullName ?? user?.email}</span>
              <ChevronDown size={16} />
            </button>
          }
        >
          <div className="px-2 py-2 text-sm">
            <div className="font-medium">{user?.fullName}</div>
            <div className="text-xs text-slate-500">{user?.email} - {user?.role}</div>
          </div>
          <Link to="/business-settings" className="flex items-center gap-2 rounded px-2 py-2 text-sm hover:bg-slate-100"><Settings size={16} /> Business settings</Link>
          <button onClick={logout} className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm hover:bg-slate-100"><LogOut size={16} /> Logout</button>
        </Dropdown>
      </div>
    </header>
  );
}