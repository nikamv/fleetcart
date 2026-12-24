import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { dateTime, money } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DataTable from '../components/DataTable.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import Badge, { ActiveBadge } from '../components/Badge.jsx';
import { Select } from '../components/FormElements.jsx';

const STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];
const tone = { DELIVERED: 'green', CANCELLED: 'red', PENDING: 'amber' };

export function CustomersPage() {
  const [params] = useSearchParams();
  const [q, setQ] = useState('');
  const [kitchenId, setKitchenId] = useState(() => params.get('kitchenId') ?? '');
  const kitchens = useQuery({ queryKey: ['options', 'kitchens'], queryFn: () => api.get('/owner/kitchens').then((r) => r.data.data) });
  const list = useQuery({
    queryKey: ['list', 'customers', q, kitchenId],
    queryFn: () => api.get('/owner/customers', { params: { ...(q ? { q } : {}), ...(kitchenId ? { kitchenId } : {}) } }).then((r) => r.data.data),
  });

  return (
    <>
      <PageHeader title="All Customers" description="View all customers across every kitchen branch." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email, or phone..." className="w-full rounded-lg border border-slate-300 bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <div className="w-56">
          <Select value={kitchenId} onChange={(e) => setKitchenId(e.target.value)}>
            <option value="">All kitchens</option>
            {(kitchens.data ?? []).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </Select>
        </div>
      </div>
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No customers yet"
          emptyDescription="Customers added by any kitchen will appear here."
          rows={list.data}
          columns={[
            { key: 'fullName', header: 'Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
            { key: 'kitchenName', header: 'Connected Kitchen', render: (r) => <Badge tone="blue">{r.kitchenName}</Badge> },
            { key: 'email', header: 'Email' },
            { key: 'phone', header: 'Phone', render: (r) => r.phone ?? '-' },
            { key: 'goal', header: 'Goal / Target', render: (r) => (r.goal || r.dailyCalories ? `${r.goal ?? ''}${r.goal && r.dailyCalories ? ' · ' : ''}${r.dailyCalories ? `${r.dailyCalories} kcal` : ''}` : '-') },
            { key: 'orderCount', header: 'Orders' },
            { key: 'createdAt', header: 'Added', render: (r) => dateTime(r.createdAt) },
            { key: 'isActive', header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
      )}
    </>
  );
}

export function OrdersPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState('');
  const [kitchenId, setKitchenId] = useState(() => params.get('kitchenId') ?? '');
  const kitchens = useQuery({ queryKey: ['options', 'kitchens'], queryFn: () => api.get('/owner/kitchens').then((r) => r.data.data) });
  const list = useQuery({
    queryKey: ['list', 'orders', status, kitchenId],
    queryFn: () => api.get('/owner/orders', { params: { ...(status ? { status } : {}), ...(kitchenId ? { kitchenId } : {}) } }).then((r) => r.data.data),
  });
  return (
    <>
      <PageHeader title="All Orders" description="Overview of orders across all kitchen branches." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-56">
          <Select value={kitchenId} onChange={(e) => setKitchenId(e.target.value)}>
            <option value="">All kitchens</option>
            {(kitchens.data ?? []).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </Select>
        </div>
        <div className="w-56">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
          </Select>
        </div>
      </div>
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No orders yet"
          emptyDescription="Orders created by kitchens will appear here."
          rows={list.data}
          columns={[
            { key: 'id', header: 'Order', render: (r) => <span className="font-mono text-xs">{r.id.slice(0, 8)}</span> },
            { key: 'kitchenName', header: 'Kitchen', render: (r) => <Badge tone="blue">{r.kitchenName}</Badge> },
            { key: 'customerName', header: 'Customer' },
            { key: 'totalAmount', header: 'Total', render: (r) => money(r.totalAmount) },
            { key: 'status', header: 'Status', render: (r) => <Badge tone={tone[r.status] ?? 'blue'}>{r.status.replaceAll('_', ' ')}</Badge> },
            { key: 'placedAt', header: 'Placed', render: (r) => dateTime(r.placedAt) },
          ]}
        />
      )}
    </>
  );
}
