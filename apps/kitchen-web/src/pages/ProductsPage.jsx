import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { DIET_LABELS, money, num } from '../lib/format.js';
import { ActiveBadge, Badge, Button, EmptyState, ErrorState, FormField, LoadingState, Modal, PageHeader, Select, TextInput } from '../components/UI.jsx';

const emptyProduct = () => ({
  name: '',
  description: '',
  dietType: 'VEG',
  basePrice: 199,
  discountPercent: 0,
  calories: 400,
  proteinG: 30,
  carbsG: 40,
  fatG: 12,
  stockQty: 20,
  isSoldOut: false,
  isActive: true,
  customizationGroups: [],
});

function ProductModal({ initial, onClose, onSaved }) {
  const [form, setForm] = useState(() => (initial?.id ? {
    ...initial,
    basePrice: Number(initial.basePrice),
    discountPercent: Number(initial.discountPercent ?? 0),
    calories: Number(initial.calories),
    proteinG: Number(initial.proteinG),
    carbsG: Number(initial.carbsG),
    fatG: Number(initial.fatG),
    stockQty: Number(initial.stockQty ?? 20),
    isSoldOut: !!initial.isSoldOut,
    customizationGroups: (initial.customizationGroups ?? []).map((g) => ({
      name: g.name,
      isRequired: g.isRequired,
      maxSelect: g.maxSelect,
      options: g.options.map((o) => ({
        name: o.name,
        priceDelta: Number(o.priceDelta),
        calories: Number(o.calories),
        proteinG: Number(o.proteinG),
        carbsG: Number(o.carbsG),
        fatG: Number(o.fatG),
      })),
    })),
  } : emptyProduct()));
  const [selectedTestOpts, setSelectedTestOpts] = useState({});
  const [error, setError] = useState('');

  const save = useMutation({
    mutationFn: (payload) => (initial?.id ? api.patch(`/kitchen/products/${initial.id}`, payload) : api.post('/kitchen/products', payload)),
    onSuccess: onSaved,
    onError: (e) => setError(e.userMessage ?? 'Failed to save product'),
  });

  // Live calculation preview: base product + any toggled customization options
  const totals = useMemo(() => {
    const sum = {
      price: Number(form.basePrice || 0),
      calories: Number(form.calories || 0),
      proteinG: Number(form.proteinG || 0),
      carbsG: Number(form.carbsG || 0),
      fatG: Number(form.fatG || 0),
    };
    form.customizationGroups.forEach((g, gi) => {
      g.options.forEach((o, oi) => {
        if (selectedTestOpts[`${gi}-${oi}`]) {
          sum.price += Number(o.priceDelta || 0);
          sum.calories += Number(o.calories || 0);
          sum.proteinG += Number(o.proteinG || 0);
          sum.carbsG += Number(o.carbsG || 0);
          sum.fatG += Number(o.fatG || 0);
        }
      });
    });
    return sum;
  }, [form, selectedTestOpts]);

  const addGroup = () => setForm((f) => ({
    ...f,
    customizationGroups: [...f.customizationGroups, { name: 'Add-ons', isRequired: false, maxSelect: 2, options: [{ name: '', priceDelta: 0, calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }] }],
  }));

  const updateGroup = (gi, patch) => setForm((f) => ({
    ...f,
    customizationGroups: f.customizationGroups.map((g, idx) => (idx === gi ? { ...g, ...patch } : g)),
  }));

  const removeGroup = (gi) => setForm((f) => ({
    ...f,
    customizationGroups: f.customizationGroups.filter((_, idx) => idx !== gi),
  }));

  const addOption = (gi) => updateGroup(gi, {
    options: [...form.customizationGroups[gi].options, { name: '', priceDelta: 0, calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }],
  });

  const updateOption = (gi, oi, patch) => updateGroup(gi, {
    options: form.customizationGroups[gi].options.map((o, idx) => (idx === oi ? { ...o, ...patch } : o)),
  });

  const removeOption = (gi, oi) => updateGroup(gi, {
    options: form.customizationGroups[gi].options.filter((_, idx) => idx !== oi),
  });

  const submit = (e) => {
    e.preventDefault();
    setError('');
    save.mutate({
      name: form.name,
      description: form.description || null,
      dietType: form.dietType,
      basePrice: Number(form.basePrice || 0),
      discountPercent: Number(form.discountPercent || 0),
      calories: Number(form.calories || 0),
      proteinG: Number(form.proteinG || 0),
      carbsG: Number(form.carbsG || 0),
      fatG: Number(form.fatG || 0),
      stockQty: Number(form.stockQty ?? 0),
      isSoldOut: !!form.isSoldOut || Number(form.stockQty ?? 0) <= 0,
      isActive: !!form.isActive,
      customizationGroups: form.customizationGroups,
    });
  };

  return (
    <Modal title={initial?.id ? 'Edit Product' : 'Create Customizable Product'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <FormField label="Product Name *">
              <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Grilled Chicken Power Bowl" />
            </FormField>
          </div>
          <FormField label="Diet Type">
            <Select value={form.dietType} onChange={(e) => setForm({ ...form, dietType: e.target.value })}>
              {Object.entries(DIET_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-6">
          <FormField label="Base Price *">
            <TextInput type="number" step="any" min="0" required value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} />
          </FormField>
          <FormField label="Discount (%)">
            <TextInput type="number" step="0.5" min="0" max="95" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
          </FormField>
          <FormField label="Stock Qty *">
            <TextInput type="number" step="1" min="0" required value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value, isSoldOut: Number(e.target.value) <= 0 })} />
          </FormField>
          <FormField label="Calories (kcal)">
            <TextInput type="number" step="any" min="0" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
          </FormField>
          <FormField label="Protein (g)">
            <TextInput type="number" step="any" min="0" value={form.proteinG} onChange={(e) => setForm({ ...form, proteinG: e.target.value })} />
          </FormField>
          <FormField label="Carbs (g)">
            <TextInput type="number" step="any" min="0" value={form.carbsG} onChange={(e) => setForm({ ...form, carbsG: e.target.value })} />
          </FormField>
          <FormField label="Fat (g)">
            <TextInput type="number" step="any" min="0" value={form.fatG} onChange={(e) => setForm({ ...form, fatG: e.target.value })} />
          </FormField>
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-medium">Customizable Add-ons / Options</h4>
              <p className="text-xs text-slate-500">Add options with extra price and nutrition. Click the checkboxes below to test the live calculation.</p>
            </div>
            <Button variant="secondary" onClick={addGroup}><span className="flex items-center gap-1"><Plus size={14} /> Add Group</span></Button>
          </div>

          {form.customizationGroups.map((g, gi) => (
            <div key={gi} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[160px]">
                  <TextInput required value={g.name} onChange={(e) => updateGroup(gi, { name: e.target.value })} placeholder="Group name (e.g. Extra Protein)" />
                </div>
                <button type="button" onClick={() => addOption(gi)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-100">+ Option</button>
                <button type="button" onClick={() => removeGroup(gi)} className="rounded-lg p-1.5 text-red-400 hover:bg-slate-100" aria-label="Remove group"><Trash2 size={15} /></button>
              </div>

              {g.options.map((o, oi) => {
                const key = `${gi}-${oi}`;
                const checked = !!selectedTestOpts[key];
                return (
                  <div key={oi} className="grid grid-cols-12 items-center gap-2">
                    <label className="col-span-1 flex justify-center" title="Test in calculator">
                      <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={checked} onChange={() => setSelectedTestOpts((s) => ({ ...s, [key]: !s[key] }))} />
                    </label>
                    <div className="col-span-3"><TextInput required placeholder="Option name" value={o.name} onChange={(e) => updateOption(gi, oi, { name: e.target.value })} /></div>
                    <div className="col-span-2"><TextInput type="number" step="any" placeholder="+Price" title="Price Delta" value={o.priceDelta} onChange={(e) => updateOption(gi, oi, { priceDelta: e.target.value })} /></div>
                    <div className="col-span-2"><TextInput type="number" step="any" min="0" placeholder="+kcal" title="Calories" value={o.calories} onChange={(e) => updateOption(gi, oi, { calories: e.target.value })} /></div>
                    <div className="col-span-1"><TextInput type="number" step="any" min="0" placeholder="P" title="Protein (g)" value={o.proteinG} onChange={(e) => updateOption(gi, oi, { proteinG: e.target.value })} /></div>
                    <div className="col-span-1"><TextInput type="number" step="any" min="0" placeholder="C" title="Carbs (g)" value={o.carbsG} onChange={(e) => updateOption(gi, oi, { carbsG: e.target.value })} /></div>
                    <div className="col-span-1"><TextInput type="number" step="any" min="0" placeholder="F" title="Fat (g)" value={o.fatG} onChange={(e) => updateOption(gi, oi, { fatG: e.target.value })} /></div>
                    <button type="button" onClick={() => removeOption(gi, oi)} className="col-span-1 flex justify-center text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Live Calculation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-400">
            <Calculator size={18} /> Live Customized Calculation
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <span>Total: <strong className="text-white">{money(totals.price)}</strong></span>
            <span>Calories: <strong className="text-white">{num(totals.calories)} kcal</strong></span>
            <span>P: <strong>{num(totals.proteinG)}g</strong></span>
            <span>C: <strong>{num(totals.carbsG)}g</strong></span>
            <span>F: <strong>{num(totals.fatG)}g</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active (visible in app)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-red-500" checked={form.isSoldOut} onChange={(e) => setForm({ ...form, isSoldOut: e.target.checked })} /> Mark Sold Out
          </label>
        </div>

        {error && <p role="alert" className="rounded bg-red-500/10 p-2 text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving...' : initial?.id ? 'Save Product' : 'Create Product'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ProductsPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (params.get('new')) { setEditing({}); setParams({}, { replace: true }); }
  }, [params, setParams]);

  const list = useQuery({
    queryKey: ['kitchen-products', activeKitchen?.id, q],
    queryFn: () => api.get('/kitchen/products', { params: q ? { q } : {} }).then((r) => r.data.data),
    refetchInterval: 5000,
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/kitchen/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kitchen-products'] }),
  });

  const quickStock = useMutation({
    mutationFn: ({ id, stockQty, isSoldOut }) => api.patch(`/kitchen/products/${id}`, { stockQty, isSoldOut }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kitchen-products'] }),
  });

  const refresh = () => {
    setEditing(null);
    qc.invalidateQueries({ queryKey: ['kitchen-products'] });
    qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Create customizable meals with live calorie, macro, and price calculations."
        actions={<Button onClick={() => setEditing({})}><span className="flex items-center gap-1"><Plus size={16} /> Add Product</span></Button>}
      />
      <div className="relative mb-4 max-w-sm">
        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="w-full rounded-lg border border-slate-300 bg-surface py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-brand-500" />
      </div>

      {list.isLoading && <LoadingState />}
      {list.isError && <ErrorState message={list.error.userMessage} onRetry={list.refetch} />}
      {list.isSuccess && list.data.length === 0 && <EmptyState title="No products yet" description='Click "Add Product" to create your first customizable product.' />}
      {list.isSuccess && list.data.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.data.map((p) => (
            <div key={p.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-surface p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{p.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge tone={p.dietType === 'NON_VEG' ? 'red' : p.dietType === 'EGG' ? 'amber' : 'green'}>{DIET_LABELS[p.dietType]}</Badge>
                      <ActiveBadge active={p.isActive} />
                      {p.isSoldOut || p.stockQty <= 0
                        ? <Badge tone="red">SOLD OUT (Qty: 0)</Badge>
                        : <Badge tone="blue">Qty: {p.stockQty}</Badge>}
                      {Number(p.discountPercent ?? 0) > 0 && (
                        <Badge tone="green">{Number(p.discountPercent)}% OFF</Badge>
                      )}
                    </div>
                  </div>
                  <div className="text-lg font-semibold text-brand-500">{money(p.basePrice)}</div>
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs">
                  <div><div className="text-slate-500">kcal</div><div className="font-semibold">{num(p.calories)}</div></div>
                  <div><div className="text-slate-500">Protein</div><div className="font-semibold">{num(p.proteinG)}g</div></div>
                  <div><div className="text-slate-500">Carbs</div><div className="font-semibold">{num(p.carbsG)}g</div></div>
                  <div><div className="text-slate-500">Fat</div><div className="font-semibold">{num(p.fatG)}g</div></div>
                </div>

                {p.customizationGroups?.length > 0 && (
                  <div className="mt-3 text-xs text-slate-500">
                    {p.customizationGroups.map((g) => (
                      <div key={g.id}><strong className="text-slate-700">{g.name}:</strong> {g.options.map((o) => `${o.name} (+${money(o.priceDelta)})`).join(', ')}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => quickStock.mutate({ id: p.id, stockQty: Math.max(0, (p.stockQty ?? 0) - 1), isSoldOut: (p.stockQty ?? 0) - 1 <= 0 })}
                    className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100"
                  >-1</button>
                  <button
                    onClick={() => quickStock.mutate({ id: p.id, stockQty: (p.stockQty ?? 0) + 5, isSoldOut: false })}
                    className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-100"
                  >+5 Qty</button>
                  <button
                    onClick={() => quickStock.mutate({ id: p.id, stockQty: p.isSoldOut ? Math.max(10, p.stockQty || 10) : 0, isSoldOut: !p.isSoldOut })}
                    className={`rounded px-2 py-0.5 text-xs font-medium ${p.isSoldOut || p.stockQty <= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}
                  >{p.isSoldOut || p.stockQty <= 0 ? 'Restock' : 'Sold Out'}</button>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setEditing(p)} className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100"><Pencil size={13} /> Edit</button>
                  <button onClick={() => remove.mutate(p.id)} className="flex items-center gap-1 rounded px-2 py-1 text-xs text-red-400 hover:bg-slate-100"><Trash2 size={13} /> Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <ProductModal initial={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}
