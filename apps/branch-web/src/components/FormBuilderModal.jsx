import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { Badge, Button, FormField, Modal, Select, TextInput } from './UI.jsx';

const FIELD_TYPE_LABELS = [
  { value: 'TEXT', label: 'Text' },
  { value: 'NUMBER', label: 'Number / Decimal' },
  { value: 'SELECT', label: 'Dropdown' },
  { value: 'BOOLEAN', label: 'Checkbox' },
  { value: 'TEXTAREA', label: 'Long Text' },
];

export default function FormBuilderModal({ formSchema, onClose }) {
  const qc = useQueryClient();
  const [newField, setNewField] = useState({
    label: '',
    fieldType: 'TEXT',
    optionsText: '',
    placeholder: '',
    isRequired: false,
  });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [error, setError] = useState('');

  const invalidate = () => qc.invalidateQueries({ queryKey: ['branch-form-schema'] });

  const addField = useMutation({
    mutationFn: (payload) => api.post('/branch/form-fields', payload),
    onSuccess: () => {
      setNewField({ label: '', fieldType: 'TEXT', optionsText: '', placeholder: '', isRequired: false });
      setError('');
      invalidate();
    },
    onError: (e) => setError(e.userMessage ?? 'Could not add field'),
  });

  const updateField = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/branch/form-fields/${id}`, payload),
    onSuccess: () => {
      setEditingId(null);
      setEditDraft(null);
      setError('');
      invalidate();
    },
    onError: (e) => setError(e.userMessage ?? 'Could not update field'),
  });

  const deleteField = useMutation({
    mutationFn: (id) => api.delete(`/branch/form-fields/${id}`),
    onSuccess: invalidate,
  });

  const handleAddField = (e) => {
    e.preventDefault();
    if (!newField.label.trim()) return;
    const options = newField.fieldType === 'SELECT'
      ? newField.optionsText.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    if (newField.fieldType === 'SELECT' && options.length === 0) {
      setError('Enter comma-separated options for a Dropdown field (e.g. Small, Medium, Large)');
      return;
    }
    addField.mutate({
      label: newField.label.trim(),
      fieldType: newField.fieldType,
      options,
      placeholder: newField.placeholder.trim() || null,
      isRequired: newField.isRequired,
    });
  };

  const startEdit = (f) => {
    setEditingId(f.id);
    setEditDraft({
      label: f.label,
      fieldType: f.fieldType,
      optionsText: Array.isArray(f.options) ? f.options.join(', ') : '',
      placeholder: f.placeholder ?? '',
      isRequired: !!f.isRequired,
    });
  };

  const saveEdit = (id) => {
    const options = editDraft.fieldType === 'SELECT'
      ? editDraft.optionsText.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    updateField.mutate({
      id,
      payload: {
        label: editDraft.label.trim(),
        fieldType: editDraft.fieldType,
        options,
        placeholder: editDraft.placeholder.trim() || null,
        isRequired: editDraft.isRequired,
      },
    });
  };

  const fields = formSchema?.fields ?? [];

  return (
    <Modal title="Customize Product Form (This Branch)" onClose={onClose} wide>
      <div className="space-y-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Default Common Fields (Always Included)</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {['Product Name *', 'Category', 'Product Type', 'Description', 'Price *', 'Discount (%)', 'Stock Qty *', 'Images'].map((c) => (
              <span key={c} className="rounded-full border border-slate-200 bg-surface px-2.5 py-1 text-xs text-slate-700">{c}</span>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Add any extra fields you need below (Text, Number/Decimal, Dropdown, Checkbox, Long Text). Values are saved as key-value pairs per product.
          </p>
        </div>

        {/* Custom Form Fields List */}
        <div className="space-y-3">
          <h4 className="font-medium">Custom Extra Fields ({fields.length})</h4>
          {fields.length === 0 && (
            <p className="text-xs text-slate-500">No extra custom fields yet. Add one below (e.g. Size, Weight, Flavor, Room Type, Diet Type).</p>
          )}
          {fields.map((f) => (
            <div key={f.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              {editingId === f.id && editDraft ? (
                <div className="grid gap-2 sm:grid-cols-12 items-end">
                  <div className="sm:col-span-3">
                    <FormField label="Label">
                      <TextInput value={editDraft.label} onChange={(e) => setEditDraft({ ...editDraft, label: e.target.value })} />
                    </FormField>
                  </div>
                  <div className="sm:col-span-3">
                    <FormField label="Type">
                      <Select value={editDraft.fieldType} onChange={(e) => setEditDraft({ ...editDraft, fieldType: e.target.value })}>
                        {FIELD_TYPE_LABELS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </Select>
                    </FormField>
                  </div>
                  <div className="sm:col-span-4">
                    <FormField label={editDraft.fieldType === 'SELECT' ? 'Options (comma-separated)' : 'Placeholder'}>
                      {editDraft.fieldType === 'SELECT' ? (
                        <TextInput value={editDraft.optionsText} onChange={(e) => setEditDraft({ ...editDraft, optionsText: e.target.value })} />
                      ) : (
                        <TextInput value={editDraft.placeholder} onChange={(e) => setEditDraft({ ...editDraft, placeholder: e.target.value })} />
                      )}
                    </FormField>
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-end gap-2 pb-1">
                    <label className="flex items-center gap-1">
                      <input type="checkbox" className="accent-brand-500" checked={editDraft.isRequired} onChange={(e) => setEditDraft({ ...editDraft, isRequired: e.target.checked })} /> Req
                    </label>
                    <button type="button" onClick={() => saveEdit(f.id)} className="text-emerald-400 hover:text-emerald-300"><Check size={15} /></button>
                    <button type="button" onClick={() => setEditingId(null)} className="text-slate-400 hover:text-slate-200"><X size={15} /></button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{f.label}</span>
                    <Badge tone="blue">{FIELD_TYPE_LABELS.find((t) => t.value === f.fieldType)?.label ?? f.fieldType}</Badge>
                    {f.isRequired && <Badge tone="amber">Required</Badge>}
                    {f.fieldType === 'SELECT' && Array.isArray(f.options) && f.options.length > 0 && (
                      <span className="text-slate-500">Options: {f.options.join(', ')}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => startEdit(f)} className="p-1 text-slate-400 hover:text-brand-500"><Pencil size={14} /></button>
                    <button type="button" onClick={() => deleteField.mutate(f.id)} className="p-1 text-red-400 hover:text-red-300"><Trash2 size={14} /></button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Add New Field Form */}
          <form onSubmit={handleAddField} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-4">
              <FormField label="Field Label *">
                <TextInput required value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })} placeholder="e.g. Size, Weight, Flavor..." />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Field Type">
                <Select value={newField.fieldType} onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}>
                  {FIELD_TYPE_LABELS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label={newField.fieldType === 'SELECT' ? 'Options (comma-separated) *' : 'Placeholder'}>
                {newField.fieldType === 'SELECT' ? (
                  <TextInput value={newField.optionsText} onChange={(e) => setNewField({ ...newField, optionsText: e.target.value })} placeholder="Small, Medium, Large" />
                ) : (
                  <TextInput value={newField.placeholder} onChange={(e) => setNewField({ ...newField, placeholder: e.target.value })} placeholder="Optional hint..." />
                )}
              </FormField>
            </div>
            <div className="sm:col-span-2 flex items-center justify-between gap-2">
              <label className="flex items-center gap-1 text-xs text-slate-700">
                <input type="checkbox" className="h-3.5 w-3.5 accent-brand-500" checked={newField.isRequired} onChange={(e) => setNewField({ ...newField, isRequired: e.target.checked })} />
                Req
              </label>
              <Button type="submit" disabled={addField.isPending}>
                <span className="flex items-center gap-1"><Plus size={14} /> Add</span>
              </Button>
            </div>
          </form>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex justify-end border-t border-slate-200 pt-3">
          <Button variant="secondary" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  );
}
