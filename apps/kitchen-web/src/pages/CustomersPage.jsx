import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateTime } from '../lib/format.js';
import { ActiveBadge, Button, DataTable, ErrorState, FormField, LoadingState, Modal, PageHeader, TextInput } from '../components/UI.jsx';

export default function CustomersPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', goal: '', dailyCalories: '', notes: '', isActive: true });

  useEffect(() => {
    if (params.get('new')) {
      setForm({ fullName: '', email: '', phone: '', goal: '', dailyCalories: '', notes: '', isActive: true });
      setEditing({});
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const openEdit = (row) => {
    setError('');
    setForm(row?.id ? {
      fullName: row.fullName,
      email: row.email,
      phone: row.phone ?? '',
      goal: row.goal ?? '',
      dailyCalories: row.dailyCalories ?? '',
      notes: row.notes ?? '',
      isActive: row.isActive,
    } : { fullName: '', email: '', phone: '', goal: '', dailyCalories: '', notes: '', isActive: true });
    setEditing(row ?? {});
  };

  const list = useQuery({
    queryKey: ['kitchen-customers', activeKitchen?.id, q],
    queryFn: () => api.get('/kitchen/customers', { params: q ? { q } : {} }).then((r) => r.data.data),
  });

  const save = useMutation({
    mutationFn: (payload) => (editing?.id ? api.patch(`/kitchen/customers/${editing.id}`, payload) : api.post('/kitchen/customers', payload)),
    onSuccess: () => {
      setEditing(null);
      qc.invalidateQueries({ queryKey: ['kitchen-customers'] });
      qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
    },
    onError: (e) => setError(e.userMessage ?? 'Failed to save customer'),
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/kitchen/customers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-customers'] });
      qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
    },
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    save.mutate({
      fullName: form.fullName,
      email: form.email,
      phone: form.phone || null,
      goal: form.goal || null,
      dailyCalories: form.dailyCalories ? Number(form.dailyCalories) : null,
      notes: form.notes || null,
      isActive: !!form.isActive,
    });
  };

  return (
    <>
      <PageHeader
        title="Customers"
        description="Customers connected to this kitchen. They also appear in the Owner's customer list."
        actions={<Button onClick={() => openEdit({})}><span className="flex items-center gap-1"><Plus size={16} /> Add Customer</span></Button>}
      />
      <div className="relative mb-4 max-w-sm">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customers..." className="w-full rounded-lg border border-slate-300 bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500" />
      </div>
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No customers yet"
          emptyDescription='Click "Add Customer" to connect your first customer to this kitchen.'
          rows={list.data}
          columns={[
            { key: 'fullName', header: 'Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
            { key: 'email', header: 'Email' },
            { key: 'phone', header: 'Phone', render: (r) => r.phone ?? '-' },
            { key: 'goal', header: 'Goal / Target', render: (r) => (r.goal || r.dailyCalories ? `${r.goal ?? ''}${r.goal && r.dailyCalories ? ' · ' : ''}${r.dailyCalories ? `${r.dailyCalories} kcal` : ''}` : '-') },
            { key: 'orderCount', header: 'Orders' },
            { key: 'createdAt', header: 'Added', render: (r) => dateTime(r.createdAt) },
            { key: 'isActive', header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
            {
              key: '_actions', header: '',
              render: (r) => (
                <div className="flex justify-end gap-1">
                  <button onClick={() => openEdit(r)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Edit"><Pencil size={16} /></button>
                  <button onClick={() => remove.mutate(r.id)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-400" aria-label="Delete"><Trash2 size={16} /></button>
                </div>
              ),
            },
          ]}
        />
      )}

      {editing && (
        <Modal title={editing.id ? 'Edit Customer' : 'Add Customer'} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="space-y-4">
            <FormField label="Full Name *"><TextInput required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Email *"><TextInput type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField>
              <FormField label="Phone"><TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Fitness Goal"><TextInput placeholder="Fat loss / Muscle gain" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} /></FormField>
              <FormField label="Daily Calories (kcal)"><TextInput type="number" min="500" max="10000" value={form.dailyCalories} onChange={(e) => setForm({ ...form, dailyCalories: e.target.value })} /></FormField>
            </div>
            <FormField label="Notes"><TextInput placeholder="Allergies or preferences" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></FormField>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active
            </label>
            {error && <p role="alert" className="rounded bg-red-500/10 p-2 text-sm text-red-300">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
