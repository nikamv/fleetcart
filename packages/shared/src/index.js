/** Database table prefixes. */
export const TABLE_PREFIXES = Object.freeze({
  OWNER: 'ow_',
  KITCHEN: 'kc_',
  CUSTOMER: 'cs_',
  COMMON: 'co_',
});

/** Authentication roles. */
export const ROLES = Object.freeze({
  OWNER: 'OWNER',
  KITCHEN_MANAGER: 'KITCHEN_MANAGER',
  KITCHEN_STAFF: 'KITCHEN_STAFF',
  CUSTOMER: 'CUSTOMER',
  DELIVERY_PARTNER: 'DELIVERY_PARTNER',
});

export const PRODUCT_TYPES = Object.freeze({
  GENERAL: 'GENERAL',
  FOOD: 'FOOD',
  CAFE: 'CAFE',
  HOTEL: 'HOTEL',
  PIZZA: 'PIZZA',
  SNACKS: 'SNACKS',
  BEVERAGE: 'BEVERAGE',
  BAKERY: 'BAKERY',
  GROCERY: 'GROCERY',
  SUPPLEMENT: 'SUPPLEMENT',
  MEAL: 'MEAL',
  DIET: 'DIET',
  B2B_BULK: 'B2B_BULK',
  COMBO: 'COMBO',
  OTHER: 'OTHER',
});

export const ORDER_TYPES = Object.freeze({
  B2C: 'B2C',
  B2B: 'B2B',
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
