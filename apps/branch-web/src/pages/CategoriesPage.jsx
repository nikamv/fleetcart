import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { ActiveBadge, Button, DataTable, ErrorState, FormField, LoadingState, Modal, PageHeader, TextInput } from '../components/UI.jsx';

export default function CategoriesPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: '', sortOrder: 0, isActive: true });
  const [error, setError] = useState('');

  const list = useQuery({
    queryKey: ['branch-categories', activeKitchen?.id],
    queryFn: () => api.get('/branch/categories').then((r) => r.data.data),
  });

  const save = useMutation({
    mutationFn: (payload) => (modal?.id
      ? api.patch(`/branch/categories/${modal.id}`, payload)
      : api.post('/branch/categories', payload)),
    onSuccess: () => {
      setModal(null);
      setError('');
      qc.invalidateQueries({ queryKey: ['branch-categories'] });
    },
    onError: (e) => setError(e.userMessage ?? 'Failed to save category'),
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/branch/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['branch-categories'] }),
  });

  const openCreate = () => {
    setError('');
    setForm({ name: '', sortOrder: 0, isActive: true });
    setModal({});
  };

  const openEdit = (cat) => {
    setError('');
    setForm({ name: cat.name, sortOrder: Number(cat.sortOrder ?? 0), isActive: !!cat.isActive });
    setModal(cat);
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    save.mutate({
      name: form.name.trim(),
      sortOrder: Number(form.sortOrder || 0),
      ...(modal?.id ? { isActive: !!form.isActive } : {}),
    });
  };

  return (
    <>
      <PageHeader
        title="Categories"
        description="Create and manage product categories for this branch. Used to showcase products in the app."
        actions={<Button onClick={openCreate}><span className="flex items-center gap-1"><Plus size={16} /> Add Category</span></Button>}
      />

      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          emptyTitle="No categories yet"
          emptyDescription='Click "Add Category" to create your first category (e.g. Coffee, Pizza, Chips).'
          rows={list.data}
          columns={[
            { key: 'name', header: 'Category Name', render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
            { key: 'sortOrder', header: 'Sort Order' },
            { key: 'products', header: 'Products', render: (r) => r._count?.meals ?? 0 },
            { key: 'isActive', header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
            {
              key: 'actions',
              header: 'Actions',
              render: (r) => (r.kitchenId ? (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => openEdit(r)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100">
                    <Pencil size={13} /> Edit
                  </button>
                  <button type="button" onClick={() => remove.mutate(r.id)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-red-400 hover:bg-slate-100">
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              ) : <span className="text-xs text-slate-500">Global</span>),
            },
          ]}
        />
      )}

      {modal && (
        <Modal title={modal.id ? 'Edit Category' : 'Add Category'} onClose={() => setModal(null)}>
          <form onSubmit={submit} className="space-y-4">
            <FormField label="Category Name *">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Espresso, Pizza, Chips" />
            </FormField>
            <FormField label="Sort Order">
              <TextInput type="number" step="1" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </FormField>
            {modal.id && (
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                Active
              </label>
            )}
            {error && <p className="text-sm text-red-400">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving...' : modal.id ? 'Save Category' : 'Create Category'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
