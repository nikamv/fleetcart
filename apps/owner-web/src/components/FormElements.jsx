import { forwardRef } from 'react';

export const FormField = ({ label, error, children, htmlFor, help }) => (
  <div className="space-y-1">
    {label && <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">{label}</label>}
    {children}
    {help && !error && <p className="text-xs text-slate-500">{help}</p>}
    {error && <p className="text-xs text-red-400">{error}</p>}
  </div>
);

const inputClass = (invalid) =>
  `w-full rounded-lg border bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 ${
    invalid ? 'border-red-500' : 'border-slate-300'
  }`;

export const TextInput = forwardRef(function TextInput({ invalid, ...props }, ref) {
  return <input ref={ref} {...props} className={inputClass(invalid)} />;
});

export const TextArea = forwardRef(function TextArea({ invalid, ...props }, ref) {
  return <textarea ref={ref} rows={3} {...props} className={inputClass(invalid)} />;
});

export const Select = forwardRef(function Select({ invalid, children, ...props }, ref) {
  return <select ref={ref} {...props} className={inputClass(invalid)}>{children}</select>;
});

export function Button({ children, variant = 'primary', ...props }) {
  const styles = {
    primary: 'bg-brand-600 text-white hover:bg-brand-500',
    secondary: 'border border-slate-300 bg-surface text-slate-700 hover:bg-slate-100',
    danger: 'bg-red-600 text-white hover:bg-red-500',
  }[variant];
  return (
    <button type="button" {...props} className={`rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 ${styles}`}>
      {children}
    </button>
  );
}