import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { dateTime } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DataTable from '../components/DataTable.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import Badge, { ActiveBadge } from '../components/Badge.jsx';

export default function PartnersPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState('');

  const list = useQuery({
    queryKey: ['owner-partners', q],
    queryFn: () => api.get('/owner/partners', { params: q ? { q } : {} }).then((r) => r.data.data),
  });

  const patchPartner = useMutation({
    mutationFn: ({ id, data }) => api.patch(`/owner/partners/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['owner-partners'] });
      qc.invalidateQueries({ queryKey: ['owner-accounts-summary'] });
    },
  });

  return (
    <>
      <PageHeader
        title="Delivery Partners"
        description="Review registered delivery partners, verify their vehicle & terms acceptance, and approve them to go online."
      />

      <div className="relative mb-4 max-w-sm">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, phone, vehicle..."
          className="w-full rounded-lg border border-slate-200 bg-surface py-2 pl-9 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No delivery partners registered yet"
          emptyDescription="Partners who sign up in the Delivery Partner App will appear here for approval."
          rows={list.data}
          columns={[
            {
              key: 'fullName',
              header: 'Partner',
              render: (r) => (
                <div>
                  <div className="font-medium text-slate-900">{r.fullName}</div>
                  <div className="text-xs text-slate-500">{r.email}</div>
                </div>
              ),
            },
            { key: 'phone', header: 'Phone', render: (r) => r.phone || '-' },
            {
              key: 'vehicle',
              header: 'Vehicle / License',
              render: (r) => (
                <div className="text-xs">
                  <div className="font-medium text-slate-800">{r.vehicleType || '-'} · {r.vehicleNumber || '-'}</div>
                  {r.licenseNumber && <div className="text-slate-500">DL: {r.licenseNumber}</div>}
                </div>
              ),
            },
            {
              key: 'duty',
              header: 'Duty',
              render: (r) => (
                <Badge tone={r.isOnline ? 'green' : 'amber'}>
                  {r.isOnline ? (r.isBusy ? 'On Delivery' : 'Online') : 'Offline'}
                </Badge>
              ),
            },
            {
              key: 'terms',
              header: 'T&C',
              render: (r) => (r.acceptedTermsAt ? <Badge tone="blue">Accepted</Badge> : <span className="text-xs text-slate-500">-</span>),
            },
            {
              key: 'isApproved',
              header: 'Approval',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => patchPartner.mutate({ id: r.id, data: { isApproved: !r.isApproved } })}
                  className="cursor-pointer"
                  title="Click to toggle approval"
                >
                  <Badge tone={r.isApproved ? 'green' : 'amber'}>{r.isApproved ? 'Approved' : 'Pending Approval'}</Badge>
                </button>
              ),
            },
            {
              key: 'isActive',
              header: 'Status',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => patchPartner.mutate({ id: r.id, data: { isActive: !r.isActive } })}
                  className="cursor-pointer"
                  title="Click to toggle active status"
                >
                  <ActiveBadge active={r.isActive} />
                </button>
              ),
            },
            { key: 'createdAt', header: 'Joined', render: (r) => dateTime(r.createdAt) },
          ]}
        />
      )}
    </>
  );
}
