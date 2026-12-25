import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Sidebar from './Sidebar.jsx';
import Header from './Header.jsx';
import { NAV_ITEMS } from '../lib/navigation.js';
import { api } from '../lib/api.js';
import { setCurrency } from '../lib/format.js';

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const title = NAV_ITEMS.find((i) => i.path === pathname)?.label ?? 'FleetCart';
  const business = useQuery({ queryKey: ['business'], queryFn: () => api.get('/owner/business').then((r) => r.data.data) });
  setCurrency(business.data?.currency);
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header title={title} onMenuClick={() => setOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}