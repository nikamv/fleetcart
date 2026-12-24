import { useQuery } from '@tanstack/react-query';
import { BookOpen, Carrot, ClipboardList, IndianRupee, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import PageHeader from '../components/PageHeader.jsx';
import DashboardCard from '../components/DashboardCard.jsx';
import DataTable from '../components/DataTable.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorState from '../components/ErrorState.jsx';
import { ActiveBadge } from '../components/Badge.jsx';

export default function ReportsPage() {
  const q = useQuery({ queryKey: ['reports', 'overview'], queryFn: () => api.get('/owner/reports/overview').then((r) => r.data.data) });
  if (q.isLoading) return <LoadingState />;
  if (q.isError) return <ErrorState message={q.error.userMessage} onRetry={q.refetch} />;
  const d = q.data;
  const totalOrders = d.ordersByStatus.reduce((s, o) => s + o.count, 0);
  return (
    <>
      <PageHeader title="Reports" description="Business overview computed live from your data." />
      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <DashboardCard label="Delivered revenue" value={money(d.revenueDelivered)} icon={IndianRupee} />
        <DashboardCard label="Orders" value={totalOrders} icon={ClipboardList} />
        <DashboardCard label="Customers" value={d.totals.customers} icon={UserRound} />
        <DashboardCard label="Ingredients" value={d.totals.ingredients} icon={Carrot} />
        <DashboardCard label="Recipes" value={d.totals.recipes} icon={BookOpen} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section>
          <h3 className="mb-3 font-semibold">Orders by status</h3>
          <DataTable rowKey="status" emptyTitle="No orders yet" rows={d.ordersByStatus} columns={[{ key: 'status', header: 'Status', render: (r) => r.status.replaceAll('_', ' ') }, { key: 'count', header: 'Orders' }]} />
        </section>
        <section>
          <h3 className="mb-3 font-semibold">Orders by kitchen</h3>
          <DataTable emptyTitle="No kitchens yet" rows={d.kitchens} columns={[{ key: 'name', header: 'Kitchen' }, { key: 'orders', header: 'Orders' }, { key: 'isActive', header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> }]} />
        </section>
        <section>
          <h3 className="mb-3 font-semibold">Meals by category</h3>
          <DataTable emptyTitle="No categories yet" rows={d.mealsByCategory} columns={[{ key: 'name', header: 'Category' }, { key: 'meals', header: 'Meals' }]} />
        </section>
      </div>
    </>
  );
}
