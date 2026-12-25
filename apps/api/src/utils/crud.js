import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../database/prisma.js';
import { validate } from '../middleware/validate.js';
import { ApiError } from './ApiError.js';
import { wrap } from './asyncHandler.js';
import { audit } from './audit.js';
import { parsePagination } from './pagination.js';

const idParams = z.object({ id: z.string().uuid('Invalid id') });

/**
 * Build a business-scoped CRUD router. Every query is filtered by req.auth.businessId.
 * @param {object} cfg
 * @param {string} cfg.model Prisma delegate name
 * @param {string} cfg.entity Entity label used for audit logs / messages
 * @param {import('zod').ZodObject<any>} cfg.createSchema
 * @param {import('zod').ZodTypeAny} [cfg.updateSchema]
 * @param {object} [cfg.include]
 * @param {(body:any, ctx:{mode:'create'|'update', businessId:string, existing?:any})=>Promise<object>|object} [cfg.toData]
 * @param {(row:any)=>any} [cfg.serialize]
 */
export function createCrudRouter(cfg) {
  const {
    model, entity, createSchema, include, orderBy = { createdAt: 'desc' },
    searchFields = ['name'], toData = (b) => b, serialize = (x) => x,
  } = cfg;
  const updateSchema = cfg.updateSchema ?? createSchema.partial();
  const db = () => prisma[model];
  const router = Router();

  router.get('/', wrap(async (req, res) => {
    const { businessId } = req.auth;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { skip, take, meta } = parsePagination(req.query);
    const where = {
      businessId,
      ...(q ? { OR: searchFields.map((f) => ({ [f]: { contains: q, mode: 'insensitive' } })) } : {}),
    };
    const [rows, total] = await Promise.all([
      db().findMany({ where, include, orderBy, skip, take }),
      db().count({ where }),
    ]);
    res.json({ success: true, data: rows.map(serialize), pagination: meta(total) });
  }));

  router.get('/:id', validate({ params: idParams }), wrap(async (req, res) => {
    const row = await db().findFirst({ where: { id: req.params.id, businessId: req.auth.businessId }, include });
    if (!row) throw new ApiError(404, 'NOT_FOUND', `${entity} not found`);
    res.json({ success: true, data: serialize(row) });
  }));

  router.post('/', validate({ body: createSchema }), wrap(async (req, res) => {
    const { businessId } = req.auth;
    const data = await toData(req.body, { mode: 'create', businessId });
    const row = await db().create({ data: { ...data, businessId }, include });
    await audit(req, 'CREATE', entity, row.id, { name: row.name });
    res.status(201).json({ success: true, data: serialize(row) });
  }));

  router.patch('/:id', validate({ params: idParams }), wrap(async (req, res) => {
    const { businessId } = req.auth;
    const existing = await db().findFirst({ where: { id: req.params.id, businessId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', `${entity} not found`);
    const body = updateSchema.parse(req.body);
    const data = await toData(body, { mode: 'update', businessId, existing });
    const row = await db().update({ where: { id: existing.id }, data, include });
    await audit(req, 'UPDATE', entity, row.id, { name: row.name });
    res.json({ success: true, data: serialize(row) });
  }));

  router.delete('/:id', validate({ params: idParams }), wrap(async (req, res) => {
    const existing = await db().findFirst({ where: { id: req.params.id, businessId: req.auth.businessId } });
    if (!existing) throw new ApiError(404, 'NOT_FOUND', `${entity} not found`);
    await db().delete({ where: { id: existing.id } });
    await audit(req, 'DELETE', entity, existing.id, { name: existing.name });
    res.json({ success: true, data: { id: existing.id } });
  }));

  return router;
}