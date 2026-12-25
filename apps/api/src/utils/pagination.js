/**
 * Parse and clamp pagination parameters (max limit 50).
 * @param {Record<string, any>} query
 * @param {number} [defaultLimit=20]
 */
export function parsePagination(query = {}, defaultLimit = 20) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 50) : Math.min(defaultLimit, 50);
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    skip,
    take: limit,
    meta(total) {
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      };
    },
  };
}
