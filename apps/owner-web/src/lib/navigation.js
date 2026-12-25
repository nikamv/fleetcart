import {
  LayoutDashboard, Settings, Building2, Users, UserRound, ClipboardList, Landmark, Megaphone, Truck, LogOut,
} from 'lucide-react';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Branches', path: '/branches', icon: Building2 },
  { label: 'Branch Logins', path: '/branch-staff', icon: Users },
  { label: 'Accounts & Payouts', path: '/accounts', icon: Landmark },
  { label: 'Delivery Partners', path: '/partners', icon: Truck },
  { label: 'App Ads', path: '/ads', icon: Megaphone },
  { label: 'Customers', path: '/customers', icon: UserRound },
  { label: 'Orders', path: '/orders', icon: ClipboardList },
  { label: 'Business Settings', path: '/business-settings', icon: Settings },
];

export const LOGOUT_ITEM = { label: 'Logout', icon: LogOut };
