import { formatCurrency } from '@fleetcart/shared';

let currency = 'INR';
export const setCurrency = (c) => { if (c) currency = c; };
export const money = (v) => (v == null || v === '' ? '-' : formatCurrency(v, currency));
export const dateTime = (v) => (v ? new Date(v).toLocaleString() : '-');
export const num = (v, d = 1) => (v == null ? '-' : Number(v).toFixed(d).replace(/\.0+$/, ''));
export const DIET_LABELS = { VEG: 'Veg', NON_VEG: 'Non-veg', EGG: 'Egg', VEGAN: 'Vegan' };
