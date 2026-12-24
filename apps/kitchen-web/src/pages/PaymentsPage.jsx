import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, CreditCard } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateTime, money } from '../lib/format.js';
import { Badge, Button, DashboardCard, DataTable, ErrorState, LoadingState, PageHeader, Select } from '../components/UI.jsx';

export default function PaymentsPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');

  const q = useQuery({
    queryKey: ['kitchen-payments', activeKitchen?.id, method, status],
    queryFn: () =>
      api
        .get('/kitchen/payments', { params: { ...(method ? { method } : {}), ...(status ? { status } : {}) } })
        .then((r) => r.data.data),
  });

  const markPaid = useMutation({
    mutationFn: (id) => api.patch(`/kitchen/payments/${id}`, { status: 'PAID' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-payments'] });
      qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
    },
  });

  return (
    <>
      <PageHeader title="Payments" description="Track Online and Cash on Delivery (COD) payments for this kitchen." />

      {q.isLoading && <LoadingState />}
      {q.isError && <ErrorState message={q.error.userMessage} onRetry={q.refetch} />}
      {q.data && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <DashboardCard label="Online Collected" value={money(q.data.summary.onlineCollected)} icon={CreditCard} />
            <DashboardCard label="COD Collected" value={money(q.data.summary.codCollected)} icon={CheckCircle2} />
            <DashboardCard label="COD Pending" value={money(q.data.summary.codPending)} icon={Banknote} hint="Collect on delivery" />
          </div>

          <div className="mb-4 flex flex-wrap gap-3">
            <div className="w-48">
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="">All methods</option>
                <option value="ONLINE">Online</option>
                <option value="COD">COD</option>
              </Select>
            </div>
            <div className="w-48">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
              </Select>
            </div>
          </div>

          <DataTable
            emptyTitle="No payments yet"
            emptyDescription="Payments appear automatically when orders are placed."
            rows={q.data.payments}
            columns={[
              { key: 'orderId', header: 'Order', render: (r) => <span className="font-mono text-xs">{r.orderId.slice(0, 8)}</span> },
              {
                key: 'customerName', header: 'Customer',
                render: (r) => (
                  <div>
                    <div className="font-medium">{r.customerName}</div>
                    {r.customerPhone && <div className="text-xs text-slate-500">{r.customerPhone}</div>}
                  </div>
                ),
              },
              {
                key: 'method', header: 'Method',
                render: (r) => (
                  <div>
                    <Badge tone={r.method === 'ONLINE' ? 'blue' : 'amber'}>{r.method}</Badge>
                    <div className="mt-1 text-xs text-slate-500">{r.provider}</div>
                  </div>
                ),
              },
              { key: 'amount', header: 'Amount', render: (r) => <span className="font-semibold">{money(r.amount)}</span> },
              {
                key: 'status', header: 'Status',
                render: (r) => <Badge tone={r.status === 'PAID' ? 'green' : r.status === 'PENDING' ? 'amber' : 'red'}>{r.status}</Badge>,
              },
              { key: 'ref', header: 'Ref', render: (r) => <span className="font-mono text-xs">{r.transactionRef ?? '-'}</span> },
              { key: 'createdAt', header: 'Date', render: (r) => dateTime(r.createdAt) },
              {
                key: '_action', header: '',
                render: (r) =>
                  r.method === 'COD' && r.status === 'PENDING' ? (
                    <Button variant="secondary" disabled={markPaid.isPending} onClick={() => markPaid.mutate(r.id)}>
                      Mark Paid
                    </Button>
                  ) : null,
              },
            ]}
          />
        </>
      )}
    </>
  );
}
