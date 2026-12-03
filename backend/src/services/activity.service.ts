import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  CreateActivityBody,
  ListActivitiesQuery,
} from '../validators/activity.validator';
import { recordAuditLog } from './audit.service';

export async function listActivities(
  query: ListActivitiesQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;

  const where: Prisma.ActivityWhereInput = {
    ...(query.type ? { type: query.type } : {}),
    ...(query.userId && !isRep ? { userId: query.userId } : {}),
    ...(query.companyId ? { companyId: query.companyId } : {}),
    ...(query.leadId ? { leadId: query.leadId } : {}),
    ...(query.opportunityId ? { opportunityId: query.opportunityId } : {}),
    ...(isRep
      ? {
          OR: [
            { userId: user.id },
            { company: { ownerId: user.id } },
            { lead: { ownerId: user.id } },
            { opportunity: { ownerId: user.id } },
          ],
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { subject: { contains: query.search, mode: 'insensitive' } },
            { summary: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { occurredAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, role: true } },
        company: { select: { id: true, name: true } },
        contact: { select: { id: true, fullName: true } },
        lead: { select: { id: true, companyName: true } },
        opportunity: { select: { id: true, title: true } },
      },
    }),
    prisma.activity.count({ where }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function createActivity(
  input: CreateActivityBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;

  if (input.companyId) {
    const company = await prisma.company.findUnique({
      where: { id: input.companyId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!company || !company.isActive) {
      throw new AppError(400, 'INVALID_COMPANY', 'Company not found or inactive.');
    }
    if (isRep && company.ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot log activity on another rep company.');
    }
  }

  if (input.leadId) {
    const lead = await prisma.lead.findUnique({
      where: { id: input.leadId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!lead || !lead.isActive) {
      throw new AppError(400, 'INVALID_LEAD', 'Lead not found or inactive.');
    }
    if (isRep && lead.ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot log activity on another rep lead.');
    }
  }

  if (input.opportunityId) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: input.opportunityId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!opp || !opp.isActive) {
      throw new AppError(
        400,
        'INVALID_OPPORTUNITY',
        'Opportunity not found or inactive.'
      );
    }
    if (isRep && opp.ownerId !== user.id) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cannot log activity on another rep opportunity.'
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.activity.create({
      data: {
        type: input.type,
        subject: input.subject,
        summary: input.summary ?? null,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        userId: user.id,
        companyId: input.companyId ?? null,
        contactId: input.contactId ?? null,
        leadId: input.leadId ?? null,
        opportunityId: input.opportunityId ?? null,
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
        company: { select: { id: true, name: true } },
        lead: { select: { id: true, companyName: true } },
        opportunity: { select: { id: true, title: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'ACTIVITY_LOGGED',
        entityType: 'ACTIVITY',
        entityId: created.id,
        newState: {
          type: created.type,
          subject: created.subject,
          companyId: created.companyId,
          leadId: created.leadId,
          opportunityId: created.opportunityId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return created;
  });
}
