import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateTime, money } from '../lib/format.js';
import { Badge, Button, DataTable, ErrorState, FormField, LoadingState, Modal, PageHeader, Select, TextInput } from '../components/UI.jsx';

const STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'];

const STAGE_STYLES = {
  PENDING: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  CONFIRMED: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  PREPARING: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  PICKED_UP: 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300',
  OUT_FOR_DELIVERY: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  DELIVERED: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
  CANCELLED: 'border-red-500/40 bg-red-500/15 text-red-400',
};

export default function OrdersPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [params, setParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ customerId: '', productId: '', quantity: 1 });
  const [error, setError] = useState('');

  useEffect(() => {
    if (params.get('new')) { setCreating(true); setParams({}, { replace: true }); }
  }, [params, setParams]);

  const list = useQuery({
    queryKey: ['kitchen-orders', activeKitchen?.id, statusFilter],
    queryFn: () => api.get('/branch/orders', { params: statusFilter ? { status: statusFilter } : {} }).then((r) => r.data.data),
    refetchInterval: 5000,
  });
  const customers = useQuery({
    queryKey: ['kitchen-customers', activeKitchen?.id, ''],
    queryFn: () => api.get('/branch/customers').then((r) => r.data.data),
  });
  const products = useQuery({
    queryKey: ['kitchen-products', activeKitchen?.id, ''],
    queryFn: () => api.get('/branch/products').then((r) => r.data.data),
  });

  const selectedProduct = useMemo(
    () => (products.data ?? []).find((p) => p.id === form.productId),
    [products.data, form.productId],
  );
  const computedTotal = selectedProduct ? Number(selectedProduct.basePrice) * Number(form.quantity || 1) : 0;

  const create = useMutation({
    mutationFn: (payload) => api.post('/branch/orders', payload),
    onSuccess: () => {
      setCreating(false);
      setForm({ customerId: '', productId: '', quantity: 1 });
      qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
      qc.invalidateQueries({ queryKey: ['kitchen-products'] });
      qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
    },
    onError: (e) => setError(e.userMessage ?? 'Failed to create order'),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/branch/orders/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-orders'] });
      qc.invalidateQueries({ queryKey: ['kitchen-products'] });
      qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
    },
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    create.mutate({
      customerId: form.customerId,
      items: [{ productId: form.productId, quantity: Number(form.quantity || 1) }],
    });
  };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Manage orders for customers connected to this branch."
        actions={<Button onClick={() => { setError(''); setCreating(true); }}><span className="flex items-center gap-1"><Plus size={16} /> New Order</span></Button>}
      />
      <div className="mb-4 max-w-xs">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All stages</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </Select>
      </div>
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No orders yet"
          emptyDescription='Click "New Order" to create an order for a customer.'
          rows={list.data}
          columns={[
            { key: 'id', header: 'Order', render: (r) => <span className="font-mono text-xs">{r.id.slice(0, 8)}</span> },
            {
              key: 'customerName', header: 'Customer & Delivery',
              render: (r) => (
                <div>
                  <div className="font-medium">{r.customerName} {r.customerPhone ? `· ${r.customerPhone}` : ''}</div>
                  {r.deliverySlot && <div className="text-xs text-emerald-400">{r.deliverySlot}</div>}
                  {r.deliveryAddress && <div className="text-xs text-slate-500">{r.deliveryAddress}</div>}
                  {r.deliveryLocationUrl && (
                    <a href={r.deliveryLocationUrl} target="_blank" rel="noreferrer" className="text-xs text-sky-400 underline">
                      Open Map Location
                    </a>
                  )}
                </div>
              ),
            },
            {
              key: 'items', header: 'Items',
              render: (r) =>
                Array.isArray(r.itemsSummary) && r.itemsSummary.length ? (
                  <div className="space-y-0.5 text-xs">
                    {r.itemsSummary.map((i, idx) => (
                      <div key={idx}>{i.quantity}x {i.name}{i.options?.length ? ` (${i.options.join(', ')})` : ''}</div>
                    ))}
                  </div>
                ) : '-',
            },
            { key: 'totalAmount', header: 'Total', render: (r) => money(r.totalAmount) },
            {
              key: 'payment', header: 'Payment',
              render: (r) => (
                <div className="space-y-1">
                  <Badge tone={r.paymentMethod === 'ONLINE' ? 'blue' : 'amber'}>{r.paymentMethod}</Badge>
                  <div className="text-xs text-slate-500">{r.paymentStatus}</div>
                </div>
              ),
            },
            {
              key: 'partner', header: 'Partner',
              render: (r) => r.partner ? (
                <div className="text-xs">
                  <div className="font-semibold text-slate-200">{r.partner.fullName}</div>
                  {r.partner.phone && <div className="text-slate-400">{r.partner.phone}</div>}
                  {r.partner.vehicleNumber && <div className="text-sky-400">{r.partner.vehicleNumber}</div>}
                </div>
              ) : (
                <span className="text-xs text-slate-500">
                  {['CONFIRMED', 'PREPARING'].includes(r.status) ? 'Pinging partners...' : 'Unassigned'}
                </span>
              ),
            },
            {
              key: 'status', header: 'Stage',
              render: (r) => (
                <select
                  value={r.status}
                  onChange={(e) => updateStatus.mutate({ id: r.id, status: e.target.value })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-brand-500 ${STAGE_STYLES[r.status] ?? 'border-slate-300 bg-slate-50 text-slate-800'}`}
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
                </select>
              ),
            },
            { key: 'placedAt', header: 'Placed', render: (r) => dateTime(r.placedAt) },
          ]}
        />
      )}

      {creating && (
        <Modal title="New Order" onClose={() => setCreating(false)}>
          <form onSubmit={submit} className="space-y-4">
            <FormField label="Customer *">
              <Select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                <option value="">Select customer...</option>
                {(customers.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.fullName} ({c.email})</option>)}
              </Select>
            </FormField>
            <FormField label="Product *">
              <Select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                <option value="">Select product...</option>
                {(products.data ?? []).map((p) => (
                  <option key={p.id} value={p.id} disabled={p.isSoldOut || p.stockQty <= 0}>
                    {p.name} — {money(p.basePrice)} ({p.isSoldOut || p.stockQty <= 0 ? 'SOLD OUT' : `${p.stockQty} left`})
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantity *">
              <TextInput
                type="number"
                min="1"
                max={selectedProduct ? Math.max(1, selectedProduct.stockQty) : 100}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </FormField>
            {selectedProduct && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                Order Total: <strong className="text-white">{money(computedTotal)}</strong> · Remaining stock after order:{' '}
                <strong>{Math.max(0, selectedProduct.stockQty - Number(form.quantity || 1))}</strong>
              </div>
            )}
            {error && <p role="alert" className="rounded bg-red-500/10 p-2 text-sm text-red-300">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
              <Button type="submit" disabled={create.isPending}>{create.isPending ? 'Creating...' : 'Create Order'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
