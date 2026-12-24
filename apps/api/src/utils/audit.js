import { prisma } from '../database/prisma.js';

/**
 * Record an owner action in ow_audit_logs. Never throws (auditing must not break requests).
 * @param {import('express').Request} req
 */
export async function audit(req, action, entityType, entityId, metadata) {
  try {
    await prisma.owAuditLog.create({
      data: {
        businessId: req.auth.businessId,
        actorId: req.auth.userId,
        action,
        entityType,
        entityId,
        metadata,
      },
    });
  } catch (err) {
    console.error('audit log failed', err.message);
  }
}