import { useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { Button, FormField, Select, TextArea, TextInput } from './FormElements.jsx';
import MapLocationPicker from './MapLocationPicker.jsx';

/** Convert form values into an API payload following the field config. */
export function toPayload(fields, values, isEdit) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'mapPicker') continue;
    if (f.createOnly && isEdit) continue;
    const v = values?.[f.name];
    switch (f.type) {
      case 'group':
        out[f.name] = toPayload(f.fields, v, isEdit);
        break;
      case 'rows':
        out[f.name] = (v ?? []).map((row) => toPayload(f.fields, row, isEdit));
        break;
      case 'number':
        out[f.name] = v === '' || v == null ? undefined : Number(v);
        break;
      case 'checkbox':
        out[f.name] = !!v;
        break;
      case 'multiselect':
        out[f.name] = v ?? [];
        break;
      case 'password':
        if (v) out[f.name] = v;
        break;
      case 'datetime-local':
        out[f.name] = v ? new Date(v).toISOString() : undefined;
        break;
      default:
        out[f.name] = v === '' || v == null ? (f.required ? '' : null) : v;
    }
  }
  return out;
}

/** Build form default values from a row (edit) or the config defaults (create). */
export function buildDefaults(fields, source = {}) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'mapPicker') continue;
    const v = source[f.name];
    switch (f.type) {
      case 'group': out[f.name] = buildDefaults(f.fields, v ?? {}); break;
      case 'rows': out[f.name] = (v ?? f.initialRows ?? []).map((r) => buildDefaults(f.fields, r)); break;
      case 'checkbox': out[f.name] = v ?? f.default ?? false; break;
      case 'multiselect': out[f.name] = v ?? []; break;
      case 'datetime-local': {
        if (!v) { out[f.name] = ''; break; }
        const dt = new Date(v);
        const pad = (n) => String(n).padStart(2, '0');
        out[f.name] = Number.isNaN(dt.getTime())
          ? ''
          : `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
        break;
      }
      default: out[f.name] = v == null ? (f.default ?? '') : String(v);
    }
  }
  return out;
}

function useOptions(optionsFrom) {
  const q = useQuery({
    queryKey: ['options', optionsFrom?.path],
    queryFn: () => api.get(`/owner/${optionsFrom.path}`).then((r) => r.data.data),
    enabled: !!optionsFrom,
  });
  return (q.data ?? []).map((o) => ({ value: o.id, label: o[optionsFrom?.labelKey ?? 'name'] }));
}

function MultiSelect({ field, control, name }) {
  const options = useOptions(field.optionsFrom);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value = [], onChange } }) => {
        const selectedSet = new Set(value);
        const filtered = options.filter((o) => o.label.toLowerCase().includes(search.trim().toLowerCase()));
        const selectedItems = options.filter((o) => selectedSet.has(o.value));

        return (
          <div className="relative space-y-2">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-left text-sm text-slate-800 hover:border-slate-400"
            >
              <span className="truncate">
                {selectedItems.length > 0
                  ? `${selectedItems.length} branch${selectedItems.length > 1 ? 'es' : ''} selected`
                  : 'Select branches...'}
              </span>
              <ChevronDown size={16} className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {selectedItems.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedItems.map((o) => (
                  <span key={o.value} className="inline-flex items-center gap-1 rounded-full border border-brand-500/40 bg-brand-500/15 px-2.5 py-0.5 text-xs text-brand-500">
                    {o.label}
                    <button
                      type="button"
                      onClick={() => onChange(value.filter((x) => x !== o.value))}
                      className="hover:text-white"
                      aria-label={`Remove ${o.label}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {open && (
              <div className="rounded-lg border border-slate-300 bg-surface p-2 shadow-xl">
                <div className="relative mb-2">
                  <Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search branches..."
                    className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto">
                  {filtered.length === 0 ? (
                    <div className="py-3 text-center text-xs text-slate-500">
                      {options.length === 0 ? (field.emptyText ?? 'No options available yet.') : 'No matching branches.'}
                    </div>
                  ) : (
                    filtered.map((o) => {
                      const on = selectedSet.has(o.value);
                      return (
                        <label
                          key={o.value}
                          className={`flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-xs ${
                            on ? 'bg-brand-500/15 text-brand-500 font-medium' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-brand-500"
                            checked={on}
                            onChange={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
                          />
                          <span>{o.label}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        );
      }}
    />
  );
}

function SelectField({ field, register, name, invalid }) {
  const dynamic = useOptions(field.optionsFrom);
  const options = field.options ?? dynamic;
  return (
    <Select id={name} invalid={invalid} {...register(name, { required: field.required && 'Required' })}>
      {!field.required || field.optionsFrom ? <option value="">{field.placeholder ?? (field.required ? 'Select...' : 'None')}</option> : null}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

function Rows({ field, prefix, ctx }) {
  const name = `${prefix}${field.name}`;
  const { fields: items, append, remove } = useFieldArray({ control: ctx.control, name });
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            {field.fields.map((sub) => (
              <FieldRenderer key={sub.name} field={sub} prefix={`${name}.${i}.`} ctx={ctx} />
            ))}
          </div>
          <button type="button" onClick={() => remove(i)} className="mt-2 flex items-center gap-1 text-xs text-red-400 hover:text-red-300">
            <Trash2 size={14} /> Remove
          </button>
        </div>
      ))}
      <Button variant="secondary" onClick={() => append(buildDefaults(field.fields, field.itemDefault ?? {}))}>
        <span className="flex items-center gap-1"><Plus size={14} /> {field.addLabel ?? 'Add row'}</span>
      </Button>
    </div>
  );
}

function ImageUploadField({ field, value, onChange, error }) {
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr('');
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const resp = await api.post('/uploads/image', { dataUrl, filename: file.name });
      onChange(resp.data.data.url);
    } catch (err) {
      setUploadErr(err.userMessage ?? 'Image upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100">
          {uploading ? 'Uploading...' : value ? 'Change Image' : 'Select Branch Image'}
          <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={handleFile} />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs text-red-400 hover:text-red-300"
          >
            Remove
          </button>
        )}
      </div>
      {value && (
        <img src={value} alt={field.label} className="h-24 w-24 rounded-lg border border-slate-200 object-cover" />
      )}
      {(uploadErr || error) && <p className="text-xs text-red-400">{uploadErr || error}</p>}
    </div>
  );
}

function getError(errors, name) {
  return name.split('.').reduce((acc, k) => acc?.[k], errors)?.message;
}

function FieldRenderer({ field, prefix = '', ctx }) {
  const { register, control, errors, isEdit, setValue, watch } = ctx;
  if (field.createOnly && isEdit) return null;
  const name = `${prefix}${field.name}`;
  const error = getError(errors, name);

  if (field.type === 'mapPicker') {
    const lat = watch('latitude');
    const lng = watch('longitude');
    return (
      <div className="col-span-full space-y-1">
        <div className="text-sm font-medium text-slate-700">{field.label} *</div>
        <MapLocationPicker
          lat={lat}
          lng={lng}
          onSelect={(nextLat, nextLng) => {
            setValue('latitude', String(nextLat), { shouldValidate: true, shouldDirty: true });
            setValue('longitude', String(nextLng), { shouldValidate: true, shouldDirty: true });
          }}
        />
      </div>
    );
  }

  if (field.type === 'group') {
    return (
      <fieldset className="col-span-full rounded-lg border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">{field.label}</legend>
        {field.help && <p className="mb-2 text-xs text-slate-500">{field.help}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {field.fields.map((sub) => <FieldRenderer key={sub.name} field={sub} prefix={`${name}.`} ctx={ctx} />)}
        </div>
      </fieldset>
    );
  }
  if (field.type === 'rows') {
    return (
      <div className="col-span-full space-y-2">
        <div className="text-sm font-medium text-slate-700">{field.label}</div>
        {field.help && <p className="text-xs text-slate-500">{field.help}</p>}
        <Rows field={field} prefix={prefix} ctx={ctx} />
      </div>
    );
  }
  if (field.type === 'checkbox') {
    return (
      <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 accent-brand-500" {...register(name)} /> {field.label}
      </label>
    );
  }
  if (field.type === 'imageUpload') {
    return (
      <div className="col-span-full">
        <FormField label={`${field.label}${field.required ? ' *' : ''}`} htmlFor={name} error={error} help={field.help}>
          <Controller
            control={control}
            name={name}
            render={({ field: { value, onChange } }) => (
              <ImageUploadField field={field} value={value} onChange={onChange} error={error} />
            )}
          />
        </FormField>
      </div>
    );
  }

  let input;
  if (field.type === 'select') input = <SelectField field={field} register={register} name={name} invalid={!!error} />;
  else if (field.type === 'multiselect') input = <MultiSelect field={field} control={control} name={name} />;
  else if (field.type === 'textarea') input = <TextArea id={name} invalid={!!error} {...register(name)} />;
  else {
    const rules = {
      required: field.required && 'Required',
      ...(field.type === 'number' && field.min != null ? { min: { value: field.min, message: `Minimum is ${field.min}` } } : {}),
      ...(field.pattern ? { pattern: { value: field.pattern, message: field.patternMessage ?? 'Invalid format' } } : {}),
    };
    input = (
      <TextInput
        id={name}
        type={field.type === 'number' ? 'number' : field.type === 'password' ? 'password' : field.type === 'email' ? 'email' : field.type === 'datetime-local' ? 'datetime-local' : 'text'}
        step={field.step ?? (field.type === 'number' ? 'any' : undefined)}
        placeholder={field.placeholder}
        autoComplete={field.type === 'password' ? 'new-password' : undefined}
        invalid={!!error}
        {...register(name, rules)}
      />
    );
  }
  const wide = field.type === 'textarea' || field.type === 'multiselect';
  return (
    <div className={wide ? 'col-span-full' : ''}>
      <FormField label={`${field.label}${field.required ? ' *' : ''}`} htmlFor={name} error={error} help={field.help}>
        {input}
      </FormField>
    </div>
  );
}

/** Config-driven form. `fields` describe inputs; see lib/resources.jsx. */
export default function ResourceForm({ fields, initial, isEdit, onSubmit, onCancel, submitting, error }) {
  const { register, control, handleSubmit, setValue, watch, formState: { errors } } = useForm({ defaultValues: initial });
  const [clientError, setClientError] = useState('');
  const ctx = { register, control, errors, isEdit, setValue, watch };
  return (
    <form
      onSubmit={handleSubmit(
        (values) => { setClientError(''); onSubmit(toPayload(fields, values, isEdit)); },
        () => setClientError('Please fix the highlighted fields.'),
      )}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => <FieldRenderer key={f.name} field={f} ctx={ctx} />)}
      </div>
      {(error || clientError) && (
        <p role="alert" className="rounded bg-red-500/10 p-2 text-sm text-red-300">{error || clientError}</p>
      )}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create'}</Button>
      </div>
    </form>
  );
}