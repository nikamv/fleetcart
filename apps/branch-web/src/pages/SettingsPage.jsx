import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Button, ErrorState, FormField, LoadingState, PageHeader, Select, TextInput } from '../components/UI.jsx';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { activeKitchen } = useAuth();
  const [form, setForm] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const query = useQuery({
    queryKey: ['kitchen-settings', activeKitchen?.id],
    queryFn: () => api.get('/branch/settings').then((r) => r.data.data),
  });

  useEffect(() => {
    if (query.data) {
      setForm({
        ...query.data,
        freeDeliveryAbove: query.data.freeDeliveryAbove ?? '',
      });
    }
  }, [query.data]);

  const save = useMutation({
    mutationFn: (payload) => api.patch('/branch/settings', payload),
    onSuccess: () => {
      setError('');
      setSavedMsg('Branch settings saved!');
      qc.invalidateQueries({ queryKey: ['kitchen-settings'] });
      qc.invalidateQueries({ queryKey: ['kitchen-dashboard'] });
      setTimeout(() => setSavedMsg(''), 3000);
    },
    onError: (e) => {
      setSavedMsg('');
      setError(e.userMessage ?? 'Failed to save settings');
    },
  });

  const submit = (e) => {
    e.preventDefault();
    if (!form) return;
    setSavedMsg('');
    setError('');
    save.mutate({
      name: form.name,
      phone: form.phone || null,
      addressLine: form.addressLine || null,
      city: form.city || null,
      pincode: form.pincode || null,
      prepTimeMins: Number(form.prepTimeMins || 30),
      discountPercent: Number(form.discountPercent || 0),
      gstEnabled: Boolean(form.gstEnabled),
      gstPercent: Number(form.gstPercent || 0),
      gstMode: form.gstMode,
      deliveryChargeEnabled: Boolean(form.deliveryChargeEnabled),
      deliveryChargeAmount: Number(form.deliveryChargeAmount || 0),
      freeDeliveryAbove: form.freeDeliveryAbove === '' ? null : Number(form.freeDeliveryAbove),
    });
  };

  if (query.isLoading || !form) return <LoadingState />;
  if (query.isError) return <ErrorState message={query.error.userMessage} onRetry={query.refetch} />;

  return (
    <>
      <PageHeader
        title="Branch Settings"
        description="Manage branch address, delivery ETA, discounts, GST (include/exclude), and delivery charges."
      />

      <form onSubmit={submit} className="space-y-6">
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          {/* Left Column: Address & ETA */}
          <div className="rounded-xl border border-slate-200 bg-surface p-5 space-y-4">
            <h2 className="text-base font-semibold">Branch Profile, Address &amp; Delivery ETA</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Branch Name *">
                <TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </FormField>
              <FormField label="Contact Phone">
                <TextInput value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 9876543210" />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Branch Address">
                  <TextInput value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} placeholder="Shop / Building, Street, Area" />
                </FormField>
              </div>
              <FormField label="City">
                <TextInput value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Pune" />
              </FormField>
              <FormField label="Pincode">
                <TextInput value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="411014" />
              </FormField>
              <FormField label="Estimated Prep + Delivery Time (mins)">
                <TextInput type="number" min="10" max="180" value={form.prepTimeMins} onChange={(e) => setForm({ ...form, prepTimeMins: e.target.value })} />
              </FormField>
              <div className="flex items-end pb-2 text-xs text-slate-500">
                Shown to customers as: <strong className="ml-1 text-brand-500">{Number(form.prepTimeMins || 30)}-{Number(form.prepTimeMins || 30) + 10} mins</strong>
              </div>
            </div>
          </div>

          {/* Right Column: Discount, GST, Delivery Charge */}
          <div className="space-y-6">
            {/* Storewide Discount */}
            <div className="rounded-xl border border-slate-200 bg-surface p-5 space-y-4">
              <h2 className="text-base font-semibold">Storewide Discount</h2>
              <p className="text-xs text-slate-500">Default discount applied to products without their own product-level discount.</p>
              <div className="max-w-xs">
                <FormField label="Branch Discount (%)">
                  <TextInput type="number" step="0.5" min="0" max="95" value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
                </FormField>
              </div>
            </div>

            {/* GST */}
            <div className="rounded-xl border border-slate-200 bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">GST Configuration</h2>
                  <p className="text-xs text-slate-500">Choose whether GST is excluded (added at checkout) or included in product prices.</p>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-500"
                    checked={!!form.gstEnabled}
                    onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
                  />
                  Enable GST
                </label>
              </div>

              {form.gstEnabled && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="GST Percentage (%)">
                    <TextInput type="number" step="0.1" min="0" max="28" value={form.gstPercent} onChange={(e) => setForm({ ...form, gstPercent: e.target.value })} />
                  </FormField>
                  <FormField label="GST Mode">
                    <Select value={form.gstMode} onChange={(e) => setForm({ ...form, gstMode: e.target.value })}>
                      <option value="EXCLUDE">Exclude (Added on top of subtotal)</option>
                      <option value="INCLUDE">Include (Already included in product price)</option>
                    </Select>
                  </FormField>
                </div>
              )}
            </div>

            {/* Delivery Charge */}
            <div className="rounded-xl border border-slate-200 bg-surface p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">Delivery Charge</h2>
                  <p className="text-xs text-slate-500">Decide whether to charge a delivery fee or offer free delivery.</p>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-brand-500"
                    checked={!!form.deliveryChargeEnabled}
                    onChange={(e) => setForm({ ...form, deliveryChargeEnabled: e.target.checked })}
                  />
                  Apply Delivery Charge
                </label>
              </div>

              {form.deliveryChargeEnabled && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Delivery Charge (₹)">
                    <TextInput type="number" step="1" min="0" max="500" value={form.deliveryChargeAmount} onChange={(e) => setForm({ ...form, deliveryChargeAmount: e.target.value })} />
                  </FormField>
                  <FormField label="Free Delivery Above ₹ (optional)">
                    <TextInput type="number" step="1" min="0" value={form.freeDeliveryAbove} onChange={(e) => setForm({ ...form, freeDeliveryAbove: e.target.value })} placeholder="e.g. 499" />
                  </FormField>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            {savedMsg && <p className="text-sm text-emerald-400">{savedMsg}</p>}
          </div>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving...' : 'Save Branch Settings'}
          </Button>
        </div>
      </form>
    </>
  );
}
