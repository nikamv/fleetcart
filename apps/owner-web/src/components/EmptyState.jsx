import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', description }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-surface py-12 text-center">
      <Inbox className="mb-3 text-slate-400" size={32} />
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
    </div>
  );
}