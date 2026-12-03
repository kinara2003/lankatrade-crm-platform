import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export interface AuditLogInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  previousState?: Prisma.InputJsonValue | null;
  newState?: Prisma.InputJsonValue | null;
  ipAddress?: string | null;
}

/**
 * Persists an immutable audit trail entry to `audit_logs`.
 * Accepts an optional Prisma transaction client (`tx`) so critical domain
 * mutations and their audit records commit or roll back atomically.
 */
export async function recordAuditLog(
  input: AuditLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;

  await client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      previousState:
        input.previousState === undefined || input.previousState === null
          ? Prisma.JsonNull
          : input.previousState,
      newState:
        input.newState === undefined || input.newState === null
          ? Prisma.JsonNull
          : input.newState,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
