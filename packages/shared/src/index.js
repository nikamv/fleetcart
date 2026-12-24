/** Database table prefixes. */
export const TABLE_PREFIXES = Object.freeze({
  OWNER: 'ow_',
  KITCHEN: 'kc_',
  CUSTOMER: 'cs_',
  COMMON: 'co_',
});

/** Authentication roles. Owner and kitchen staff are the only roles in Phase 1/2. */
export const ROLES = Object.freeze({
  OWNER: 'OWNER',
  KITCHEN_MANAGER: 'KITCHEN_MANAGER',
  KITCHEN_STAFF: 'KITCHEN_STAFF',
  CUSTOMER: 'CUSTOMER',
});

export const API_VERSION = 'v1';

/**
 * Format a number as currency.
 * @param {number|string} value
 * @param {string} [currency='INR']
 * @returns {string}
 */
export function formatCurrency(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(value));
}
