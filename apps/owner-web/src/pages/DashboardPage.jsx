import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Search, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getHealth } from '@fleetcart/api-client';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DashboardCard from '../components/DashboardCard.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Badge, { ActiveBadge } from '../components/Badge.jsx';
import Modal from '../components/Modal.jsx';

const PAGE_SIZE = 4;

export default function DashboardPage() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => getHealth(api) });
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/owner/dashboard').then((r) => r.data.data) });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(null);

  const d = dash.data;

  const filteredBranches = useMemo(() => {
    const list = d?.kitchenStats ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((k) => (
      k.name.toLowerCase().includes(q)
      || k.code.toLowerCase().includes(q)
      || (k.city ?? '').toLowerCase().includes(q)
    ));
  }, [d?.kitchenStats, search]);

  const totalPages = Math.max(1, Math.ceil(filteredBranches.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedBranches = filteredBranches.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="Owner Dashboard"
        description="Overview of all branches, sales, and platform commission earnings."
        actions={<span className="text-xs text-slate-500">API: {health.isSuccess ? <span className="text-emerald-400">{health.data.status}</span> : health.isError ? <span className="text-red-400">unreachable</span> : '...'}</span>}
      />
      {dash.isLoading && <LoadingState />}
      {dash.isError && <ErrorState message={dash.error.userMessage} onRetry={dash.refetch} />}
      {d && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardCard label="Total Branches" value={d.totalKitchens} icon={Building2} />
            <DashboardCard label="Active Branches" value={d.activeKitchens} icon={CheckCircle2} />
            <DashboardCard label="Total Customers" value={d.customers} icon={UserRound} hint="Across all branches" />
            <DashboardCard label="Total Orders" value={d.orders} icon={ClipboardList} hint="Across all branches" />
          </div>

          {/* Paginated Branch-Wise Compact Cards (4 per page) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold">Branch-Wise Overview ({filteredBranches.length})</h3>
                <p className="text-xs text-slate-500">Click any branch card to view detailed earnings and operations.</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search branches..."
                  className="w-full rounded-lg border border-slate-200 bg-surface py-1.5 pl-8 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
            </div>

            {filteredBranches.length === 0 ? (
              <EmptyState title="No branches found" description='Create a branch under Branches or clear your search filter.' />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {pagedBranches.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setSelectedBranch(k)}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-surface p-4 text-left transition hover:border-brand-500/60 hover:bg-slate-100/60"
                    >
                      <div className="w-full">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="truncate text-sm font-semibold text-slate-900">{k.name}</h4>
                            <p className="truncate text-[11px] text-slate-500">{k.code}{k.city ? ` · ${k.city}` : ''}</p>
                          </div>
                          <ActiveBadge active={k.isActive} />
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5">
                          <div>
                            <div className="text-[11px] text-slate-500">Today Sales</div>
                            <div className="text-sm font-bold text-slate-900">{money(k.todaySales)}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">All-Time</div>
                            <div className="text-sm font-bold text-slate-900">{money(k.totalSales)}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Our Earning ({k.commissionPct}%)</div>
                            <div className="text-sm font-bold text-brand-500">{money(k.ownerEarned)}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Branch Net</div>
                            <div className="text-sm font-bold text-emerald-400">{money(k.branchNet)}</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex w-full items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                        <span>Orders: <strong className="text-slate-700">{k.totalOrders}</strong></span>
                        <span>Products: <strong className="text-slate-700">{k.productsCount}</strong></span>
                        <span className="font-medium text-brand-500">Details →</span>
                      </div>
                    </button>
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500">
                    <span>
                      Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredBranches.length)} of {filteredBranches.length} branches
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <ChevronLeft size={14} /> Prev
                      </button>
                      <span className="px-2 font-medium text-slate-800">Page {safePage} / {totalPages}</span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        Next <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {selectedBranch && (
        <Modal title={`${selectedBranch.name} (${selectedBranch.code})`} onClose={() => setSelectedBranch(null)} wide>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <ActiveBadge active={selectedBranch.isActive} />
              <Badge tone="blue">Commission: {selectedBranch.commissionPct}%</Badge>
              <Badge tone="blue">Radius: {selectedBranch.deliveryRadiusKm} km</Badge>
              {selectedBranch.supportsB2C && <Badge tone="green">B2C</Badge>}
              {selectedBranch.supportsB2B && <Badge tone="amber">B2B</Badge>}
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-500">Gross Sales</div>
                <div className="mt-0.5 text-lg font-bold text-slate-900">{money(selectedBranch.totalSales)}</div>
                <div className="text-[11px] text-slate-500">{selectedBranch.totalOrders} total orders</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Our Earning (Owner Cut)</div>
                <div className="mt-0.5 text-lg font-bold text-brand-500">{money(selectedBranch.ownerEarned)}</div>
                <div className="text-[11px] text-slate-500">{selectedBranch.commissionPct}% per order</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Branch Net Earning</div>
                <div className="mt-0.5 text-lg font-bold text-emerald-400">{money(selectedBranch.branchNet)}</div>
                <div className="text-[11px] text-slate-500">Pending: {money(selectedBranch.pendingPayout)} · Paid: {money(selectedBranch.paidPayout)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs text-slate-500">Today&apos;s Sales</div>
                <div className="mt-1 font-semibold">{money(selectedBranch.todaySales)}</div>
                <div className="text-[11px] text-slate-500">{selectedBranch.todayOrders} orders</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs text-slate-500">Products</div>
                <div className="mt-1 font-semibold">{selectedBranch.productsCount}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs text-slate-500">Customers</div>
                <div className="mt-1 font-semibold">{selectedBranch.customersCount}</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="text-xs text-slate-500">Staff Logins</div>
                <div className="mt-1 font-semibold">{selectedBranch.staffCount}</div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 p-3 text-xs text-slate-500 space-y-1">
              <div><strong className="text-slate-700">City:</strong> {selectedBranch.city || '-'}</div>
              <div><strong className="text-slate-700">Address:</strong> {selectedBranch.addressLine || '-'}</div>
              <div><strong className="text-slate-700">Phone:</strong> {selectedBranch.phone || '-'}</div>
              <div><strong className="text-slate-700">Coordinates:</strong> {selectedBranch.latitude ?? '-'}, {selectedBranch.longitude ?? '-'}</div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-3 text-xs">
              <Link to={`/customers?kitchenId=${selectedBranch.id}`} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-100">
                View Customers
              </Link>
              <Link to={`/orders?kitchenId=${selectedBranch.id}`} className="rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-100">
                View Orders
              </Link>
              <Link to="/accounts" className="rounded-lg bg-brand-600 px-3 py-2 font-medium text-white hover:bg-brand-500">
                Accounts &amp; Payouts
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
