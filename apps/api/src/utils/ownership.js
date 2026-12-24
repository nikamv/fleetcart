import { prisma } from '../database/prisma.js';
import { ApiError } from './ApiError.js';

/**
 * Ensure every id belongs to the given business. Prevents referencing another tenant's data.
 * @param {string} model Prisma delegate name, e.g. 'coIngredient'
 */
export async function assertOwned(model, ids, businessId, label) {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const count = await prisma[model].count({ where: { id: { in: unique }, businessId } });
  if (count !== unique.length) {
    throw new ApiError(400, 'INVALID_REFERENCE', `One or more ${label} values do not exist`);
  }
}