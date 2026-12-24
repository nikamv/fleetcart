import { AlertTriangle } from 'lucide-react';

export default function ErrorState({ message = 'Something went wrong', onRetry }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-red-500/30 bg-red-500/10 py-8 text-center" role="alert">
      <AlertTriangle className="mb-2 text-red-400" size={28} />
      <p className="text-sm text-red-300">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-500">Retry</button>
      )}
    </div>
  );
}