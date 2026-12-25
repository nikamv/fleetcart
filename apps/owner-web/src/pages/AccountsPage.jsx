import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, IndianRupee, Landmark, Truck } from 'lucide-react';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DashboardCard from '../components/DashboardCard.jsx';
import Badge from '../components/Badge.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import Modal from '../components/Modal.jsx';

export default function AccountsPage() {
  const qc = useQueryClient();
  const [payoutModal, setPayoutModal] = useState(null);
  const [utrReference, setUtrReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const summary = useQuery({
    queryKey: ['owner-accounts-summary'],
    queryFn: () => api.get('/owner/accounts/summary').then((r) => r.data.data),
  });

  const settle = useMutation({
    mutationFn: (payload) => api.post('/owner/accounts/payouts', payload),
    onSuccess: () => {
      setPayoutModal(null);
      setUtrReference('');
      setNotes('');
      setError('');
      qc.invalidateQueries({ queryKey: ['owner-accounts-summary'] });
    },
    onError: (e) => setError(e.userMessage ?? 'Failed to record payout'),
  });

  const toggleApproval = useMutation({
    mutationFn: ({ id, isApproved }) => api.patch(`/owner/partners/${id}`, { isApproved }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['owner-accounts-summary'] }),
  });

  if (summary.isLoading) return <LoadingState />;
  if (summary.isError) return <ErrorState message={summary.error.userMessage} onRetry={summary.refetch} />;

  const d = summary.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts & Settlements"
        description="Track platform Gross Sales, Owner Commission, Branch Payables, and Delivery Partner Payouts."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard label="Gross Sales" value={money(d.grossSales)} hint={`${d.totalOrders} orders`} icon={IndianRupee} />
        <DashboardCard label="Owner Commission" value={money(d.ownerCommissionEarned)} hint="Platform cut earned" icon={Landmark} />
        <DashboardCard
          label="Branch Pending Payable"
          value={money(d.branchPendingTotal)}
          hint={`Paid: ${money(d.branchPaidTotal)}`}
          icon={CheckCircle2}
        />
        <DashboardCard
          label="Partner Pending Payable"
          value={money(d.partnerPendingTotal)}
          hint={`Paid: ${money(d.partnerPaidTotal)}`}
          icon={Truck}
        />
      </div>

      {/* Branch Settlements */}
      <div className="rounded-xl border border-slate-200 bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Branch Settlements</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Branch</th>
                <th className="py-2 pr-4">Comm %</th>
                <th className="py-2 pr-4">Gross</th>
                <th className="py-2 pr-4">Owner Cut</th>
                <th className="py-2 pr-4">Pending</th>
                <th className="py-2 pr-4">Paid</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {d.branches.map((b) => (
                <tr key={b.kitchenId} className="text-slate-800">
                  <td className="py-3 pr-4 font-medium">{b.name} <span className="text-xs text-slate-500">({b.code})</span></td>
                  <td className="py-3 pr-4">{b.commissionPct}%</td>
                  <td className="py-3 pr-4">{money(b.grossAmount)}</td>
                  <td className="py-3 pr-4 text-emerald-400">{money(b.commissionAmount)}</td>
                  <td className="py-3 pr-4 text-amber-300 font-medium">{money(b.pendingAmount)}</td>
                  <td className="py-3 pr-4 text-slate-500">{money(b.paidAmount)}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={b.pendingAmount <= 0}
                      onClick={() => { setError(''); setPayoutModal({ targetType: 'BRANCH', targetId: b.kitchenId, name: b.name, amount: b.pendingAmount }); }}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Mark Paid
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delivery Partner Approvals & Payouts */}
      <div className="rounded-xl border border-slate-200 bg-surface p-5">
        <h2 className="mb-4 text-base font-semibold text-slate-900">Delivery Partners & Payouts</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Partner</th>
                <th className="py-2 pr-4">Approval</th>
                <th className="py-2 pr-4">Total Earned</th>
                <th className="py-2 pr-4">Pending</th>
                <th className="py-2 pr-4">Paid</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {d.partners.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">No delivery partners registered yet.</td></tr>
              )}
              {d.partners.map((p) => (
                <tr key={p.partnerId} className="text-slate-800">
                  <td className="py-3 pr-4">
                    <div className="font-medium">{p.fullName}</div>
                    <div className="text-xs text-slate-500">{p.phone || '-'}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleApproval.mutate({ id: p.partnerId, isApproved: !p.isApproved })}
                      className="cursor-pointer"
                    >
                      <Badge tone={p.isApproved ? 'green' : 'amber'}>{p.isApproved ? 'Approved' : 'Pending Approval'}</Badge>
                    </button>
                  </td>
                  <td className="py-3 pr-4">{money(p.totalEarned)}</td>
                  <td className="py-3 pr-4 text-amber-300 font-medium">{money(p.pendingAmount)}</td>
                  <td className="py-3 pr-4 text-slate-500">{money(p.paidAmount)}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={p.pendingAmount <= 0}
                      onClick={() => { setError(''); setPayoutModal({ targetType: 'PARTNER', targetId: p.partnerId, name: p.fullName, amount: p.pendingAmount }); }}
                      className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Mark Paid
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Payout Batches */}
      {d.recentBatches?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-surface p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Recent Payout Batches</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">UTR Reference</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Paid At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {d.recentBatches.map((b) => (
                  <tr key={b.id} className="text-slate-800">
                    <td className="py-2.5 pr-4"><Badge tone="blue">{b.targetType}</Badge></td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{b.utrReference}</td>
                    <td className="py-2.5 pr-4 font-medium text-emerald-400">{money(b.totalAmount)}</td>
                    <td className="py-2.5 pr-4 text-slate-500">{new Date(b.paidAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {payoutModal && (
        <Modal title={`Settle ${payoutModal.targetType === 'BRANCH' ? 'Branch' : 'Partner'} Payout`} onClose={() => setPayoutModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError('');
              settle.mutate({ targetType: payoutModal.targetType, targetId: payoutModal.targetId, utrReference, notes });
            }}
            className="space-y-4"
          >
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="text-slate-500">Paying to: <span className="font-medium text-slate-900">{payoutModal.name}</span></div>
              <div className="mt-1 text-lg font-bold text-brand-500">{money(payoutModal.amount)}</div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">UTR / Bank Reference *</label>
              <input
                required
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="e.g. UTR1234567890"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Weekly settlement"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"
              />
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayoutModal(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 hover:bg-slate-100">Cancel</button>
              <button type="submit" disabled={settle.isPending} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">
                {settle.isPending ? 'Saving...' : 'Confirm Paid'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
