import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateTime, money } from '../lib/format.js';
import { Badge, ErrorState, LoadingState, PageHeader } from '../components/UI.jsx';

export default function WalletPage() {
  const { activeKitchen } = useAuth();

  const wallet = useQuery({
    queryKey: ['kitchen-wallet', activeKitchen?.id],
    queryFn: () => api.get('/kitchen/wallet').then((r) => r.data.data),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branch Wallet & Ledger"
        description="Order-by-order gross revenue, Owner commission deducted, and net branch earnings."
      />

      {wallet.isLoading && <LoadingState />}
      {wallet.isError && <ErrorState message={wallet.error.userMessage} onRetry={wallet.refetch} />}
      {wallet.isSuccess && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="text-xs text-slate-500">Total Gross</div>
              <div className="mt-1 text-2xl font-bold">{money(wallet.data.summary.totalGross)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="text-xs text-slate-500">Owner Commission Deducted</div>
              <div className="mt-1 text-2xl font-bold text-amber-400">-{money(wallet.data.summary.totalCommission)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="text-xs text-slate-500">Pending Payout</div>
              <div className="mt-1 text-2xl font-bold text-emerald-400">{money(wallet.data.summary.pendingBalance)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-surface p-4">
              <div className="text-xs text-slate-500">Settled Balance</div>
              <div className="mt-1 text-2xl font-bold text-sky-400">{money(wallet.data.summary.settledBalance)}</div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-surface p-4">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Gross</th>
                  <th className="py-2 pr-4">Commission</th>
                  <th className="py-2 pr-4">Net Earning</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">UTR Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {wallet.data.entries.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500">No delivered orders in ledger yet.</td></tr>
                )}
                {wallet.data.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-xs">#{e.orderId.slice(0, 8)}</div>
                      <div className="text-xs text-slate-500">{dateTime(e.createdAt)}</div>
                    </td>
                    <td className="py-3 pr-4"><Badge tone="blue">{e.order?.orderType ?? 'B2C'}</Badge></td>
                    <td className="py-3 pr-4">{money(e.grossAmount)}</td>
                    <td className="py-3 pr-4 text-amber-400">-{money(e.commissionAmount)} ({Number(e.commissionPct)}%)</td>
                    <td className="py-3 pr-4 font-semibold text-emerald-400">{money(e.netAmount)}</td>
                    <td className="py-3 pr-4"><Badge tone={e.status === 'PAID' ? 'green' : 'amber'}>{e.status}</Badge></td>
                    <td className="py-3 font-mono text-xs">{e.payoutBatch?.utrReference ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
