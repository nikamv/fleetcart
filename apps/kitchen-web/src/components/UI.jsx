import { forwardRef, useState } from 'react';
import { AlertTriangle, Inbox, X } from 'lucide-react';

const tones = {
  green: 'bg-emerald-500/15 text-emerald-400',
  gray: 'bg-slate-200 text-slate-600',
  amber: 'bg-amber-500/15 text-amber-300',
  red: 'bg-red-500/15 text-red-300',
  blue: 'bg-sky-500/15 text-sky-300',
};

export function Badge({ tone = 'gray', children }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export const ActiveBadge = ({ active }) => <Badge tone={active ? 'green' : 'gray'}>{active ? 'Active' : 'Inactive'}</Badge>;

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-2xl font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function DashboardCard({ label, value, icon: Icon, hint }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-surface p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        {Icon && <Icon size={20} className="text-brand-500" />}
      </div>
      <div className="mt-2 text-3xl font-semibold">{value}</div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-slate-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-500" />
      {label}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', description }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-surface py-12 text-center">
      <Inbox className="mb-3 text-slate-400" size={32} />
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
    </div>
  );
}

export function ErrorState({ message = 'Something went wrong', onRetry }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-red-500/30 bg-red-500/10 py-8 text-center" role="alert">
      <AlertTriangle className="mb-2 text-red-400" size={28} />
      <p className="text-sm text-red-300">{message}</p>
      {onRetry && <button onClick={onRetry} className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-500">Retry</button>}
    </div>
  );
}

export function DataTable({ columns, rows, rowKey = 'id', emptyTitle = 'No records', emptyDescription, pageSize = 8 }) {
  const [page, setPage] = useState(1);
  if (!rows?.length) return <EmptyState title={emptyTitle} description={emptyDescription} />;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const visible = rows.slice(start, start + pageSize);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-surface">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>{columns.map((c) => <th key={c.key} className="whitespace-nowrap px-4 py-3 font-medium">{c.header}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((row) => (
              <tr key={row[rowKey]} className="hover:bg-slate-100/50">
                {columns.map((c) => <td key={c.key} className="px-4 py-3 align-top">{c.render ? c.render(row) : row[c.key]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Showing {start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-1 text-slate-700">Page {currentPage} of {totalPages}</span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4">
      <div className={`my-8 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-xl border border-slate-200 bg-surface shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export const FormField = ({ label, error, children, htmlFor }) => (
  <div className="space-y-1">
    {label && <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">{label}</label>}
    {children}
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
