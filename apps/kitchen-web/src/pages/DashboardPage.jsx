import { useQuery } from '@tanstack/react-query';
import { ClipboardList, IndianRupee, Plus, UserRound, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateTime, money, setCurrency } from '../lib/format.js';
import { Badge, DashboardCard, DataTable, ErrorState, LoadingState, PageHeader } from '../components/UI.jsx';

export default function DashboardPage() {
  const { activeKitchen } = useAuth();
  const q = useQuery({
    queryKey: ['kitchen-dashboard', activeKitchen?.id],
    queryFn: () => api.get('/kitchen/dashboard').then((r) => r.data.data),
  });
  if (q.data?.currency) setCurrency(q.data.currency);

  return (
    <>
      <PageHeader
        title={q.data?.kitchen ? `${q.data.kitchen.name} (${q.data.kitchen.code})` : 'Kitchen Dashboard'}
        description="Manage your kitchen products, customers, and orders."
      />
      {q.isLoading && <LoadingState />}
      {q.isError && <ErrorState message={q.error.userMessage} onRetry={q.refetch} />}
      {q.data && (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <DashboardCard label="Today's Sales" value={money(q.data.todaySales)} icon={IndianRupee} hint={`Total: ${money(q.data.totalSales)}`} />
            <DashboardCard label="Today's Orders" value={q.data.todayOrdersCount} icon={ClipboardList} hint={`${q.data.ordersCount} total orders`} />
            <DashboardCard label="Products" value={q.data.productsCount} icon={UtensilsCrossed} hint={`${q.data.activeProducts} active`} />
            <DashboardCard label="Customers" value={q.data.customersCount} icon={UserRound} hint="Connected to this kitchen" />
            <DashboardCard label="All Orders" value={q.data.ordersCount} icon={ClipboardList} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <section className="lg:col-span-2">
              <h3 className="mb-3 font-semibold">Recent Orders</h3>
              <DataTable
                emptyTitle="No orders yet"
                emptyDescription="Create your first order from the Orders page."
                rows={q.data.recentOrders}
                columns={[
                  { key: 'customerName', header: 'Customer', render: (r) => <span className="font-medium">{r.customerName}</span> },
                  {
                    key: 'items', header: 'Items',
                    render: (r) =>
                      Array.isArray(r.itemsSummary) && r.itemsSummary.length
                        ? r.itemsSummary.map((i, idx) => <div key={idx} className="text-xs">{i.quantity}x {i.name}</div>)
                        : '-',
                  },
                  { key: 'totalAmount', header: 'Total', render: (r) => money(r.totalAmount) },
                  { key: 'status', header: 'Status', render: (r) => <Badge tone="blue">{r.status.replaceAll('_', ' ')}</Badge> },
                  { key: 'placedAt', header: 'Placed', render: (r) => dateTime(r.placedAt) },
                ]}
              />
            </section>
            <section>
              <h3 className="mb-3 font-semibold">Quick Actions</h3>
              <div className="space-y-2">
                <Link to="/products?new=1" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-sm hover:bg-slate-100">
                  <Plus size={16} className="text-brand-500" /> Create Customizable Product
                </Link>
                <Link to="/customers?new=1" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-sm hover:bg-slate-100">
                  <Plus size={16} className="text-brand-500" /> Add Customer
                </Link>
                <Link to="/orders?new=1" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-4 py-3 text-sm hover:bg-slate-100">
                  <Plus size={16} className="text-brand-500" /> New Order
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
