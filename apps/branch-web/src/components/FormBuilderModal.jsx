import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { Badge, Button, FormField, Modal, Select, TextInput } from './UI.jsx';

const BUSINESS_TYPES = ['GENERAL', 'CAFE', 'HOTEL', 'FOOD', 'PIZZA', 'CHIPS', 'GROCERY'];
const FIELD_TYPES = ['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN', 'TEXTAREA'];

const PRESETS = {
  CAFE: [
    { label: 'Cup Size', fieldType: 'SELECT', options: ['Small', 'Medium', 'Large'], isRequired: true },
    { label: 'Roast / Brew', fieldType: 'SELECT', options: ['Light', 'Medium', 'Dark', 'Cold Brew'] },
    { label: 'Milk Option', fieldType: 'SELECT', options: ['Regular', 'Oat', 'Almond', 'Soy', 'Black'] },
  ],
  PIZZA: [
    { label: 'Pizza Size', fieldType: 'SELECT', options: ['Regular 7"', 'Medium 10"', 'Large 13"'], isRequired: true },
    { label: 'Crust Type', fieldType: 'SELECT', options: ['Hand Tossed', 'Thin Crust', 'Cheese Burst', 'Pan'] },
    { label: 'Extra Cheese', fieldType: 'BOOLEAN', options: [] },
  ],
  HOTEL: [
    { label: 'Suite / Plan', fieldType: 'SELECT', options: ['Room Only', 'Breakfast Included', 'Half Board', 'Full Board'], isRequired: true },
    { label: 'Guest Capacity', fieldType: 'NUMBER', placeholder: 'e.g. 2' },
    { label: 'Amenities', fieldType: 'TEXT', placeholder: 'WiFi, AC, Balcony...' },
  ],
  CHIPS: [
    { label: 'Flavor', fieldType: 'TEXT', placeholder: 'e.g. Classic Salted, Masala', isRequired: true },
    { label: 'Net Weight (g)', fieldType: 'NUMBER', placeholder: 'e.g. 150', isRequired: true },
    { label: 'Pack Type', fieldType: 'SELECT', options: ['Single Pack', 'Family Pack', 'Carton Box'] },
  ],
  FOOD: [
    { label: 'Spice Level', fieldType: 'SELECT', options: ['Mild', 'Medium', 'Spicy', 'Extra Hot'] },
    { label: 'Portion Size', fieldType: 'SELECT', options: ['Half', 'Full', 'Family'] },
  ],
  GROCERY: [
    { label: 'Brand', fieldType: 'TEXT', placeholder: 'Brand name' },
    { label: 'Unit / Weight', fieldType: 'TEXT', placeholder: 'e.g. 1 kg, 500 ml', isRequired: true },
  ],
};

export default function FormBuilderModal({ formSchema, categories, onClose }) {
  const qc = useQueryClient();
  const [businessCategory, setBusinessCategory] = useState(formSchema?.businessCategory ?? 'GENERAL');
  const [showNutritionFields, setShowNutritionFields] = useState(formSchema?.showNutritionFields ?? false);
  const [newCategory, setNewCategory] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [newField, setNewField] = useState({
    label: '',
    fieldType: 'TEXT',
    optionsText: '',
    placeholder: '',
    isRequired: false,
  });
  const [error, setError] = useState('');

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['branch-form-schema'] });
    qc.invalidateQueries({ queryKey: ['branch-categories'] });
  };

  const saveSettings = useMutation({
    mutationFn: (payload) => api.patch('/branch/form-schema', payload),
    onSuccess: invalidate,
    onError: (e) => setError(e.userMessage ?? 'Failed to save form settings'),
  });

  const addCategory = useMutation({
    mutationFn: (name) => api.post('/branch/categories', { name }),
    onSuccess: () => { setNewCategory(''); invalidate(); },
    onError: (e) => setError(e.userMessage ?? 'Could not add category'),
  });

  const deleteCategory = useMutation({
    mutationFn: (id) => api.delete(`/branch/categories/${id}`),
    onSuccess: invalidate,
  });

  const updateCategory = useMutation({
    mutationFn: ({ id, name }) => api.patch(`/branch/categories/${id}`, { name }),
    onSuccess: () => { setEditingCatId(null); setEditingCatName(''); invalidate(); },
    onError: (e) => setError(e.userMessage ?? 'Could not update category'),
  });

  const addField = useMutation({
    mutationFn: (payload) => api.post('/branch/form-fields', payload),
    onSuccess: () => {
      setNewField({ label: '', fieldType: 'TEXT', optionsText: '', placeholder: '', isRequired: false });
      setError('');
      invalidate();
    },
    onError: (e) => setError(e.userMessage ?? 'Could not add field'),
  });

  const deleteField = useMutation({
    mutationFn: (id) => api.delete(`/branch/form-fields/${id}`),
    onSuccess: invalidate,
  });

  const applyPreset = async () => {
    setError('');
    await saveSettings.mutateAsync({ businessCategory, showNutritionFields: businessCategory === 'FOOD' || businessCategory === 'GENERAL' ? showNutritionFields : false });
    const list = PRESETS[businessCategory] ?? [];
    for (const f of list) {
      try {
        await api.post('/branch/form-fields', f);
      } catch {
        // ignore duplicates if field key already exists
      }
    }
    invalidate();
  };

  const handleAddField = (e) => {
    e.preventDefault();
    if (!newField.label.trim()) return;
    const options = newField.fieldType === 'SELECT'
      ? newField.optionsText.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    addField.mutate({
      label: newField.label.trim(),
      fieldType: newField.fieldType,
      options,
      placeholder: newField.placeholder.trim() || null,
      isRequired: newField.isRequired,
    });
  };

  const fields = formSchema?.fields ?? [];

  return (
    <Modal title="Customize Product Form & Categories" onClose={onClose} wide>
      <div className="space-y-6">
        {/* Business Type & Common Field Toggles */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[180px] flex-1">
              <FormField label="Business Type">
                <Select value={businessCategory} onChange={(e) => setBusinessCategory(e.target.value)}>
                  {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </FormField>
            </div>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-500"
                checked={showNutritionFields}
                onChange={(e) => {
                  const next = e.target.checked;
                  setShowNutritionFields(next);
                  saveSettings.mutate({ businessCategory, showNutritionFields: next });
                }}
              />
              Show Nutrition (kcal / macros)
            </label>
            <Button
              variant="secondary"
              onClick={() => saveSettings.mutate({ businessCategory, showNutritionFields })}
              disabled={saveSettings.isPending}
            >
              Save Settings
            </Button>
            {PRESETS[businessCategory] && (
              <Button onClick={applyPreset}>
                <span className="flex items-center gap-1"><Sparkles size={14} /> Load {businessCategory} Fields</span>
              </Button>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Common fields (Name, Category, Price, B2B Price, Stock, Images) always stay on the form. Customize your extra fields and categories below.
          </p>
        </div>

        {/* Dynamic Categories */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h4 className="font-medium">Dynamic Categories ({categories.length})</h4>
          <div className="flex gap-2">
            <TextInput
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="e.g. Espresso, Wood-Fired Pizza, Chips, Suites..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newCategory.trim()) {
                  e.preventDefault();
                  addCategory.mutate(newCategory.trim());
                }
              }}
            />
            <Button
              variant="secondary"
              disabled={!newCategory.trim() || addCategory.isPending}
              onClick={() => addCategory.mutate(newCategory.trim())}
            >
              <span className="flex items-center gap-1"><Plus size={14} /> Add Category</span>
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.length === 0 && <span className="text-xs text-slate-500">No categories yet. Add your first category above.</span>}
            {categories.map((c) => (
              <div key={c.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700">
                {editingCatId === c.id ? (
                  <>
                    <input
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      className="w-28 rounded border border-slate-300 bg-surface px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => editingCatName.trim() && updateCategory.mutate({ id: c.id, name: editingCatName.trim() })}
                      className="text-emerald-400 hover:text-emerald-300"
                      aria-label="Save category"
                    >
                      <Check size={13} />
                    </button>
                    <button type="button" onClick={() => setEditingCatId(null)} className="text-slate-400 hover:text-slate-200" aria-label="Cancel edit">
                      <X size={13} />
                    </button>
                  </>
                ) : (
                  <>
                    <span>{c.name}</span>
                    {c.kitchenId && (
                      <>
                        <button
                          type="button"
                          onClick={() => { setEditingCatId(c.id); setEditingCatName(c.name); }}
                          className="text-slate-400 hover:text-brand-500"
                          aria-label={`Edit ${c.name}`}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCategory.mutate(c.id)}
                          className="text-red-400 hover:text-red-300"
                          aria-label={`Delete ${c.name}`}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Custom Form Fields */}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h4 className="font-medium">Custom Form Fields ({fields.length})</h4>
          {fields.length > 0 && (
            <div className="space-y-2">
              {fields.map((f) => (
                <div key={f.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{f.label}</span>
                    <Badge tone="blue">{f.fieldType}</Badge>
                    {f.isRequired && <Badge tone="amber">Required</Badge>}
                    {f.fieldType === 'SELECT' && Array.isArray(f.options) && f.options.length > 0 && (
                      <span className="text-slate-500">Options: {f.options.join(', ')}</span>
                    )}
                  </div>
                  <button type="button" onClick={() => deleteField.mutate(f.id)} className="p-1 text-red-400 hover:text-red-300">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddField} className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-12 items-end">
            <div className="sm:col-span-4">
              <FormField label="Field Label *">
                <TextInput required value={newField.label} onChange={(e) => setNewField({ ...newField, label: e.target.value })} placeholder="e.g. Crust Type" />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="Field Type">
                <Select value={newField.fieldType} onChange={(e) => setNewField({ ...newField, fieldType: e.target.value })}>
                  {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Select>
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label={newField.fieldType === 'SELECT' ? 'Options (comma-separated)' : 'Placeholder'}>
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
              <Button type="submit" disabled={addField.isPending}>Add</Button>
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
