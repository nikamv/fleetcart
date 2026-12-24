import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import PageHeader from './PageHeader.jsx';
import DataTable from './DataTable.jsx';
import LoadingState from './LoadingState.jsx';
import ErrorState from './ErrorState.jsx';
import Modal from './Modal.jsx';
import ResourceForm, { buildDefaults } from './ResourceForm.jsx';
import { Button } from './FormElements.jsx';

/** Generic list + create/edit/delete page driven by a resource config. */
export default function ResourcePage({ config }) {
  const { title, description, path, columns, fields, itemLabel, toForm, searchable = true, wide = false, emptyDescription } = config;
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = create, row = edit
  const [toDelete, setToDelete] = useState(null);
  const [formError, setFormError] = useState('');

  const list = useQuery({
    queryKey: ['list', path, q],
    queryFn: () => api.get(`/owner/${path}`, { params: q ? { q } : {} }).then((r) => r.data.data),
  });

  useEffect(() => {
    if (params.get('new')) {
      setEditing({});
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['list'] });
    qc.invalidateQueries({ queryKey: ['options'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['reports'] });
  };

  const save = useMutation({
    mutationFn: (payload) =>
      editing?.id ? api.patch(`/owner/${path}/${editing.id}`, payload) : api.post(`/owner/${path}`, payload),
    onSuccess: () => { setEditing(null); setFormError(''); refresh(); },
    onError: (e) => setFormError(e.userMessage),
  });

  const remove = useMutation({
    mutationFn: (row) => api.delete(`/owner/${path}/${row.id}`),
    onSuccess: () => { setToDelete(null); refresh(); },
  });

  const actionColumn = {
    key: '_actions',
    header: '',
    render: (row) => (
      <div className="flex justify-end gap-1">
        <button onClick={() => { setFormError(''); setEditing(row); }} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label="Edit"><Pencil size={16} /></button>
        <button onClick={() => { remove.reset(); setToDelete(row); }} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-400" aria-label="Delete"><Trash2 size={16} /></button>
      </div>
    ),
  };

  const isEdit = !!editing?.id;
  const initial = buildDefaults(fields, isEdit ? { ...editing, ...(toForm ? toForm(editing) : {}) } : {});

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={<Button onClick={() => { setFormError(''); setEditing({}); }}><span className="flex items-center gap-1"><Plus size={16} /> Add {itemLabel}</span></Button>}
      />
      {searchable && (
        <div className="relative mb-4 max-w-sm">
          <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${title.toLowerCase()}...`}
            className="w-full rounded-lg border border-slate-300 bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
      )}
      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && (
        <DataTable
          columns={[...columns, actionColumn]}
          rows={list.data}
          emptyTitle={q ? 'No matching results' : `No ${title.toLowerCase()} yet`}
          emptyDescription={q ? 'Try a different search.' : emptyDescription ?? `Click "Add ${itemLabel}" to create the first one.`}
        />
      )}

      {editing && (
        <Modal title={`${isEdit ? 'Edit' : 'Add'} ${itemLabel}`} onClose={() => setEditing(null)} wide={wide}>
          <ResourceForm
            key={editing.id ?? 'new'}
            fields={fields}
            initial={initial}
            isEdit={isEdit}
            submitting={save.isPending}
            error={formError}
            onCancel={() => setEditing(null)}
            onSubmit={(payload) => { setFormError(''); save.mutate(payload); }}
          />
        </Modal>
      )}

      {toDelete && (
        <Modal title={`Delete ${itemLabel}`} onClose={() => setToDelete(null)}>
          <p className="text-sm text-slate-600">Delete <strong>{toDelete.name ?? toDelete.fullName ?? 'this record'}</strong>? This cannot be undone.</p>
          {remove.isError && <p role="alert" className="mt-3 rounded bg-red-500/10 p-2 text-sm text-red-300">{remove.error.userMessage}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(toDelete)}>{remove.isPending ? 'Deleting...' : 'Delete'}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

