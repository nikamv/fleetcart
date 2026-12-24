import {
  LayoutDashboard, Settings, Building2, Users, UserRound, ClipboardList, LogOut,
} from 'lucide-react';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Kitchens', path: '/kitchens', icon: Building2 },
  { label: 'Kitchen Logins', path: '/kitchen-staff', icon: Users },
  { label: 'Customers', path: '/customers', icon: UserRound },
  { label: 'Orders', path: '/orders', icon: ClipboardList },
  { label: 'Business Settings', path: '/business-settings', icon: Settings },
];

export const LOGOUT_ITEM = { label: 'Logout', icon: LogOut };
