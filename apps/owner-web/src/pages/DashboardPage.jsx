import { useQuery } from '@tanstack/react-query';
import { Building2, CheckCircle2, ClipboardList, Plus, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getHealth } from '@gymfuel/api-client';
import { api } from '../lib/api.js';
import { dateTime, money } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DashboardCard from '../components/DashboardCard.jsx';
import DataTable from '../components/DataTable.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { ActiveBadge } from '../components/Badge.jsx';

const QUICK_ACTIONS = [
  { label: 'Add Kitchen Branch', to: '/kitchens?new=1' },
  { label: 'Create Kitchen Login', to: '/kitchen-staff?new=1' },
  { label: 'View All Customers', to: '/customers' },
  { label: 'View All Orders', to: '/orders' },
];

export default function DashboardPage() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => getHealth(api) });
  const dash = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/owner/dashboard').then((r) => r.data.data) });
  const d = dash.data;

  return (
    <>
      <PageHeader
        title="Owner Dashboard"
        description="Create kitchens and kitchen logins. View kitchen-wise sales, orders, products, and customers below."
        actions={<span className="text-xs text-slate-500">API: {health.isSuccess ? <span className="text-emerald-400">{health.data.status}</span> : health.isError ? <span className="text-red-400">unreachable</span> : '...'}</span>}
      />
      {dash.isLoading && <LoadingState />}
      {dash.isError && <ErrorState message={dash.error.userMessage} onRetry={dash.refetch} />}
      {d && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardCard label="Total Kitchens" value={d.totalKitchens} icon={Building2} />
            <DashboardCard label="Active Kitchens" value={d.activeKitchens} icon={CheckCircle2} />
            <DashboardCard label="Total Customers" value={d.customers} icon={UserRound} hint="Across all kitchens" />
            <DashboardCard label="Total Orders" value={d.orders} icon={ClipboardList} hint="Across all kitchens" />
          </div>

          {/* Kitchen-Wise Cards */}
          <section className="mb-8">
            <h3 className="mb-3 font-semibold">Kitchen-Wise Overview</h3>
            {!d.kitchenStats?.length ? (
              <EmptyState title="No kitchens yet" description='Click "Add Kitchen Branch" to create your first kitchen.' />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {d.kitchenStats.map((k) => (
                  <div key={k.id} className="rounded-xl border border-slate-200 bg-surface p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-base font-semibold">{k.name}</h4>
                        <p className="text-xs text-slate-500">{k.code}{k.city ? ` · ${k.city}` : ''}</p>
                      </div>
                      <ActiveBadge active={k.isActive} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                      <div>
                        <div className="text-xs text-slate-500">Today&apos;s Sales</div>
                        <div className="text-lg font-semibold text-brand-500">{money(k.todaySales)}</div>
                        <div className="text-xs text-slate-500">{k.todayOrders} orders today</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-500">All-Time Sales</div>
                        <div className="text-lg font-semibold">{money(k.totalSales)}</div>
                        <div className="text-xs text-slate-500">{k.totalOrders} total orders</div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span>Products: <strong className="text-slate-700">{k.productsCount}</strong></span>
                      <span>Customers: <strong className="text-slate-700">{k.customersCount}</strong></span>
                      <span>Staff: <strong className="text-slate-700">{k.staffCount}</strong></span>
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-slate-200 pt-3 text-xs">
                      <Link to={`/customers?kitchenId=${k.id}`} className="flex-1 rounded-lg border border-slate-200 py-1.5 text-center hover:bg-slate-100">
                        View Customers
                      </Link>
                      <Link to={`/orders?kitchenId=${k.id}`} className="flex-1 rounded-lg border border-slate-200 py-1.5 text-center hover:bg-slate-100">
                        View Orders
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="lg:col-span-2">
              <h3 className="mb-3 font-semibold">Recent Activity</h3>
              <DataTable
                emptyTitle="No activity yet"
                emptyDescription="Create your first kitchen branch to get started."
                rows={d.recentActivity}
                columns={[
                  { key: 'event', header: 'Event', render: (r) => <span><span className="font-medium">{r.action.toLowerCase()}</span> {r.entityType}{r.name ? ` "${r.name}"` : ''}</span> },
                  { key: 'actor', header: 'By', render: (r) => r.actor ?? '-' },
                  { key: 'createdAt', header: 'When', render: (r) => dateTime(r.createdAt) },
                ]}
              />
            </section>
            <section>
              <h3 className="mb-3 font-semibold">Quick Actions</h3>
              <div className="space-y-2">
                {QUICK_ACTIONS.map((a) => (
                  <Link key={a.label} to={a.to} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-sm hover:bg-slate-100">
                    <Plus size={16} className="text-brand-500" /> {a.label}
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
