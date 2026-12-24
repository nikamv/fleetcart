import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import PageHeader from '../components/PageHeader.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import { Button, FormField, TextInput } from '../components/FormElements.jsx';

export default function BusinessSettingsPage() {
  const qc = useQueryClient();
  const [saved, setSaved] = useState(false);
  const biz = useQuery({ queryKey: ['business'], queryFn: () => api.get('/owner/business').then((r) => r.data.data) });
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  useEffect(() => { if (biz.data) reset({ ...biz.data, legalName: biz.data.legalName ?? '' }); }, [biz.data, reset]);

  const save = useMutation({
    mutationFn: (v) => api.put('/owner/business', { ...v, legalName: v.legalName || null }),
    onSuccess: () => { setSaved(true); qc.invalidateQueries({ queryKey: ['business'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); },
  });

  return (
    <>
      <PageHeader title="Business Settings" description="Business profile, timezone and currency. Timestamps are stored in UTC." />
      {biz.isLoading && <LoadingState />}
      {biz.isError && <ErrorState message={biz.error.userMessage} onRetry={biz.refetch} />}
      {biz.isSuccess && (
        <form onSubmit={handleSubmit((v) => { setSaved(false); save.mutate(v); })} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-surface p-6">
          <FormField label="Business name *" htmlFor="name" error={errors.name?.message}>
            <TextInput id="name" {...register('name', { required: 'Required' })} invalid={!!errors.name} />
          </FormField>
          <FormField label="Legal name" htmlFor="legalName"><TextInput id="legalName" {...register('legalName')} /></FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Timezone *" htmlFor="timezone" error={errors.timezone?.message} help="IANA name, e.g. Asia/Kolkata">
              <TextInput id="timezone" {...register('timezone', { required: 'Required' })} invalid={!!errors.timezone} />
            </FormField>
            <FormField label="Currency *" htmlFor="currency" error={errors.currency?.message} help="3-letter code, e.g. INR">
              <TextInput id="currency" {...register('currency', { required: 'Required' })} invalid={!!errors.currency} />
            </FormField>
          </div>
          {save.isError && <p role="alert" className="rounded bg-red-500/10 p-2 text-sm text-red-300">{save.error.userMessage}</p>}
          {saved && <p className="rounded bg-emerald-500/10 p-2 text-sm text-emerald-400">Settings saved.</p>}
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save settings'}</Button>
        </form>
      )}
    </>
  );
}
