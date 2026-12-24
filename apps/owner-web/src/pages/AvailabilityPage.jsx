import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import PageHeader from '../components/PageHeader.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Badge from '../components/Badge.jsx';
import { Button, Select } from '../components/FormElements.jsx';

export default function AvailabilityPage() {
  const qc = useQueryClient();
  const [kitchenId, setKitchenId] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [saved, setSaved] = useState(false);

  const kitchens = useQuery({ queryKey: ['options', 'kitchens'], queryFn: () => api.get('/owner/kitchens').then((r) => r.data.data) });
  const meals = useQuery({
    queryKey: ['availability', kitchenId],
    queryFn: () => api.get(`/owner/kitchens/${kitchenId}/availability`).then((r) => r.data.data),
    enabled: !!kitchenId,
  });
  useEffect(() => {
    if (meals.data) setSelected(new Set(meals.data.filter((m) => m.isAvailable).map((m) => m.id)));
  }, [meals.data]);

  const save = useMutation({
    mutationFn: () => api.put(`/owner/kitchens/${kitchenId}/availability`, { mealIds: [...selected] }),
    onSuccess: () => { setSaved(true); qc.invalidateQueries({ queryKey: ['availability', kitchenId] }); },
  });

  const toggle = (id) => {
    setSaved(false);
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  };

  return (
    <>
      <PageHeader title="Kitchen Availability" description="Choose which meals each kitchen branch can serve." />
      {kitchens.isLoading && <LoadingState />}
      {kitchens.isError && <ErrorState message={kitchens.error.userMessage} onRetry={kitchens.refetch} />}
      {kitchens.isSuccess && kitchens.data.length === 0 && <EmptyState title="No kitchens yet" description="Create a kitchen branch first." />}
      {kitchens.isSuccess && kitchens.data.length > 0 && (
        <div className="max-w-2xl space-y-4">
          <Select value={kitchenId} onChange={(e) => { setKitchenId(e.target.value); setSaved(false); }}>
            <option value="">Select a kitchen...</option>
            {kitchens.data.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.code})</option>)}
          </Select>
          {kitchenId && meals.isLoading && <LoadingState />}
          {kitchenId && meals.isError && <ErrorState message={meals.error.userMessage} onRetry={meals.refetch} />}
          {meals.isSuccess && meals.data.length === 0 && <EmptyState title="No meals yet" description="Create meals first." />}
          {meals.isSuccess && meals.data.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="space-y-1">
                {meals.data.map((m) => (
                  <label key={m.id} className="flex cursor-pointer items-center gap-3 rounded px-2 py-2 hover:bg-slate-100">
                    <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={selected.has(m.id)} onChange={() => toggle(m.id)} />
                    <span className="flex-1 text-sm">{m.name}</span>
                    {!m.isActive && <Badge>Inactive meal</Badge>}
                  </label>
                ))}
              </div>
              {save.isError && <p role="alert" className="mt-3 rounded bg-red-500/10 p-2 text-sm text-red-300">{save.error.userMessage}</p>}
              {saved && <p className="mt-3 rounded bg-emerald-500/10 p-2 text-sm text-emerald-400">Availability saved.</p>}
              <div className="mt-4"><Button disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? 'Saving...' : `Save (${selected.size} available)`}</Button></div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
