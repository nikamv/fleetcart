import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppLayout from './components/AppLayout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import BusinessSettingsPage from './pages/BusinessSettingsPage.jsx';
import ResourceRoute from './pages/ResourceRoute.jsx';
import AccountsPage from './pages/AccountsPage.jsx';
import PartnersPage from './pages/PartnersPage.jsx';
import { CustomersPage, OrdersPage } from './pages/ListPages.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="/branches" element={<ResourceRoute name="branches" />} />
          <Route path="/branch-staff" element={<ResourceRoute name="branch-staff" />} />
          <Route path="/accounts" element={<AccountsPage />} />
          <Route path="/partners" element={<PartnersPage />} />
          <Route path="/ads" element={<ResourceRoute name="ads" />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/business-settings" element={<BusinessSettingsPage />} />
          <Route path="*" element={<PlaceholderPage title="Page not found" notFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
