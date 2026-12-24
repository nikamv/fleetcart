import { useState } from 'react';
import EmptyState from './EmptyState.jsx';

/**
 * @param {{ columns: { key: string, header: string, render?: (row: any) => any }[], rows: any[], rowKey?: string, pageSize?: number }} props
 */
export default function DataTable({ columns, rows, rowKey = 'id', emptyTitle = 'No records', emptyDescription, pageSize = 8 }) {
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
