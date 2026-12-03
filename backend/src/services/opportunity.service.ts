import {
  ActivityType,
  OpportunityStage,
  Prisma,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  CreateOpportunityBody,
  KANBAN_STAGES,
  ListOpportunitiesQuery,
  UpdateOpportunityBody,
} from '../validators/opportunity.validator';
import { recordAuditLog } from './audit.service';

export const STAGE_DEFAULT_PROBABILITY: Record<OpportunityStage, number> = {
  QUALIFICATION: 20,
  NEEDS_ANALYSIS: 40,
  PROPOSAL: 60,
  NEGOTIATION: 80,
  WON: 100,
  LOST: 0,
  PROSPECTING: 20,
  PROPOSAL_SENT: 60,
};

export function computeWeightedValue(dealValue: number, probability: number): number {
  return Number((dealValue * (probability / 100)).toFixed(2));
}

function normalizeKanbanStage(stage: OpportunityStage): OpportunityStage {
  if (stage === OpportunityStage.PROSPECTING) return OpportunityStage.QUALIFICATION;
  if (stage === OpportunityStage.PROPOSAL_SENT) return OpportunityStage.PROPOSAL;
  return stage;
}

function assertOpportunityAccess(ownerId: string, user: AuthenticatedUser): void {
  if (user.role === Role.SALES_REPRESENTATIVE && ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only access opportunities assigned to them.'
    );
  }
}

function formatOpportunityDto<
  T extends {
    estimatedValue: Prisma.Decimal;
    dealValue: Prisma.Decimal | null;
    probability: number;
    stage: OpportunityStage;
  },
>(opp: T) {
  const effectiveDealValue = Number(opp.dealValue ?? opp.estimatedValue);
  const weightedValue = computeWeightedValue(effectiveDealValue, opp.probability);
  return {
    ...opp,
    estimatedValue: Number(opp.estimatedValue),
    dealValue: opp.dealValue !== null ? Number(opp.dealValue) : effectiveDealValue,
    weightedValue,
  };
}

export async function listOpportunities(
  query: ListOpportunitiesQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  const effectiveIsActive = isRep ? 'true' : query.isActive;
  const effectiveOwnerId = isRep ? user.id : query.ownerId;

  const baseWhere: Prisma.OpportunityWhereInput = {
    ...(effectiveOwnerId ? { ownerId: effectiveOwnerId } : {}),
    ...(effectiveIsActive !== 'all'
      ? { isActive: effectiveIsActive === 'true' }
      : {}),
    ...(query.companyId ? { companyId: query.companyId } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { company: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
    ...(query.minLkr !== undefined || query.maxLkr !== undefined
      ? {
          estimatedValue: {
            ...(query.minLkr !== undefined ? { gte: query.minLkr } : {}),
            ...(query.maxLkr !== undefined ? { lte: query.maxLkr } : {}),
          },
        }
      : {}),
  };

  const where: Prisma.OpportunityWhereInput = {
    ...baseWhere,
    ...(query.stage ? { stage: query.stage } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total, allForBoard] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ updatedAt: 'desc' }],
      include: {
        company: { select: { id: true, name: true, city: true } },
        contact: { select: { id: true, fullName: true, phone: true } },
        product: { select: { id: true, sku: true, name: true } },
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    }),
    prisma.opportunity.count({ where }),
    prisma.opportunity.findMany({
      where: baseWhere,
      select: {
        stage: true,
        estimatedValue: true,
        dealValue: true,
        probability: true,
      },
    }),
  ]);

  const summaryMap = new Map<
    OpportunityStage,
    { stage: OpportunityStage; count: number; totalLkr: number; weightedLkr: number }
  >();
  for (const st of KANBAN_STAGES) {
    summaryMap.set(st, { stage: st, count: 0, totalLkr: 0, weightedLkr: 0 });
  }

  let openPipelineLkr = 0;
  let weightedPipelineLkr = 0;
  let wonRevenueLkr = 0;

  for (const opp of allForBoard) {
    const val = Number(opp.dealValue ?? opp.estimatedValue);
    const weighted = computeWeightedValue(val, opp.probability);
    const bucketStage = normalizeKanbanStage(opp.stage);
    const bucket = summaryMap.get(bucketStage);
    if (bucket) {
      bucket.count += 1;
      bucket.totalLkr = Number((bucket.totalLkr + val).toFixed(2));
      bucket.weightedLkr = Number((bucket.weightedLkr + weighted).toFixed(2));
    }

    if (opp.stage === OpportunityStage.WON) {
      wonRevenueLkr = Number((wonRevenueLkr + val).toFixed(2));
    } else if (opp.stage !== OpportunityStage.LOST) {
      openPipelineLkr = Number((openPipelineLkr + val).toFixed(2));
      weightedPipelineLkr = Number((weightedPipelineLkr + weighted).toFixed(2));
    }
  }

  return {
    items: rows.map(formatOpportunityDto),
    stageSummaries: Array.from(summaryMap.values()),
    totals: {
      openPipelineLkr,
      weightedPipelineLkr,
      wonRevenueLkr,
      totalCount: allForBoard.length,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getOpportunityById(id: string, user: AuthenticatedUser) {
  const opp = await prisma.opportunity.findUnique({
    where: { id },
    include: {
      company: { select: { id: true, name: true, city: true, phone: true } },
      contact: { select: { id: true, fullName: true, email: true, phone: true } },
      product: { select: { id: true, sku: true, name: true, unitPrice: true } },
      owner: { select: { id: true, name: true, email: true, role: true } },
      activities: {
        orderBy: { occurredAt: 'desc' },
        include: { user: { select: { id: true, name: true } } },
      },
      tasks: {
        orderBy: { dueDate: 'asc' },
        include: { assignedTo: { select: { id: true, name: true } } },
      },
    },
  });

  if (!opp) {
    throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
  }

  assertOpportunityAccess(opp.ownerId, user);

  return formatOpportunityDto(opp);
}

export async function createOpportunity(
  input: CreateOpportunityBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const company = await prisma.company.findUnique({
    where: { id: input.companyId },
    select: { id: true, isActive: true, ownerId: true },
  });

  if (!company || !company.isActive) {
    throw new AppError(400, 'INVALID_COMPANY', 'Company not found or inactive.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && company.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only create opportunities for their assigned companies.'
    );
  }

  let targetOwnerId = user.id;
  if (input.ownerId && input.ownerId !== user.id) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only Sales Managers and Administrators can assign opportunities to other users.'
      );
    }
    const targetOwner = await prisma.user.findUnique({
      where: { id: input.ownerId },
      select: { id: true, isActive: true },
    });
    if (!targetOwner || !targetOwner.isActive) {
      throw new AppError(400, 'INVALID_OWNER', 'Assigned owner must be an active user.');
    }
    targetOwnerId = input.ownerId;
  }

  const stage = input.stage ?? OpportunityStage.QUALIFICATION;
  const dealVal = input.dealValue ?? input.estimatedValue!;
  const estVal = input.estimatedValue ?? dealVal;
  const probability =
    stage === OpportunityStage.WON
      ? 100
      : stage === OpportunityStage.LOST
        ? 0
        : (input.probability ?? STAGE_DEFAULT_PROBABILITY[stage]);

  if (stage === OpportunityStage.WON && (!dealVal || dealVal <= 0 || !input.wonLostDate)) {
    throw new AppError(
      400,
      'WON_VALIDATION_FAILED',
      'WON opportunities require dealValue > 0 and wonLostDate.'
    );
  }

  if (stage === OpportunityStage.LOST && (!input.lostReason || !input.lostReason.trim())) {
    throw new AppError(
      400,
      'LOST_VALIDATION_FAILED',
      'LOST opportunities require a non-empty lostReason.'
    );
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.opportunity.create({
      data: {
        title: input.title,
        companyId: input.companyId,
        contactId: input.contactId ?? null,
        productId: input.productId ?? null,
        ownerId: targetOwnerId,
        stage,
        estimatedValue: estVal,
        dealValue: dealVal,
        probability,
        currency: 'LKR',
        expectedCloseDate: input.expectedCloseDate
          ? new Date(input.expectedCloseDate)
          : null,
        wonLostDate: input.wonLostDate
          ? new Date(input.wonLostDate)
          : stage === OpportunityStage.LOST
            ? new Date()
            : null,
        lostReason: stage === OpportunityStage.LOST ? input.lostReason ?? null : null,
        isActive: true,
      },
      include: {
        company: { select: { id: true, name: true, city: true } },
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'OPPORTUNITY_CREATED',
        entityType: 'OPPORTUNITY',
        entityId: created.id,
        newState: {
          title: created.title,
          stage: created.stage,
          dealValue: Number(created.dealValue),
          probability: created.probability,
          weightedValue: computeWeightedValue(Number(created.dealValue), created.probability),
          currency: 'LKR',
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatOpportunityDto(created);
  });
}

export async function updateOpportunity(
  id: string,
  input: UpdateOpportunityBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.opportunity.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
  }

  assertOpportunityAccess(existing.ownerId, user);

  if (!existing.isActive) {
    throw new AppError(400, 'OPPORTUNITY_INACTIVE', 'Cannot modify a deactivated opportunity.');
  }

  if (input.ownerId && input.ownerId !== existing.ownerId) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only Sales Managers and Administrators can reassign opportunities.'
      );
    }
    const newOwner = await prisma.user.findUnique({
      where: { id: input.ownerId },
      select: { id: true, isActive: true },
    });
    if (!newOwner || !newOwner.isActive) {
      throw new AppError(400, 'INVALID_OWNER', 'Target owner must be an active user.');
    }
  }

  const nextStage = input.stage ?? existing.stage;
  const nextDealVal =
    input.dealValue !== undefined
      ? input.dealValue
      : existing.dealValue !== null
        ? Number(existing.dealValue)
        : Number(existing.estimatedValue);
  const nextEstVal = input.estimatedValue ?? nextDealVal ?? Number(existing.estimatedValue);
  const nextWonLostDate =
    input.wonLostDate !== undefined ? input.wonLostDate : existing.wonLostDate;
  const nextLostReason =
    input.lostReason !== undefined ? input.lostReason : existing.lostReason;

  // Defense-in-depth business rule checks
  if (nextStage === OpportunityStage.WON) {
    if (!nextDealVal || Number(nextDealVal) <= 0 || !nextWonLostDate) {
      throw new AppError(
        400,
        'WON_VALIDATION_FAILED',
        'WON opportunities require dealValue > 0 in LKR and wonLostDate.'
      );
    }
  }

  if (nextStage === OpportunityStage.LOST) {
    if (!nextLostReason || nextLostReason.trim().length < 2) {
      throw new AppError(
        400,
        'LOST_VALIDATION_FAILED',
        'LOST opportunities require a non-empty lostReason.'
      );
    }
  }

  const stageChanged = input.stage !== undefined && input.stage !== existing.stage;
  let nextProbability = existing.probability;
  if (nextStage === OpportunityStage.WON) {
    nextProbability = 100;
  } else if (nextStage === OpportunityStage.LOST) {
    nextProbability = 0;
  } else if (input.probability !== undefined) {
    nextProbability = input.probability;
  } else if (stageChanged) {
    nextProbability = STAGE_DEFAULT_PROBABILITY[nextStage];
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.opportunity.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
        ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
        ...(input.productId !== undefined ? { productId: input.productId } : {}),
        ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
        stage: nextStage,
        estimatedValue: nextEstVal,
        dealValue: nextDealVal,
        probability: nextProbability,
        ...(input.expectedCloseDate !== undefined
          ? {
              expectedCloseDate: input.expectedCloseDate
                ? new Date(input.expectedCloseDate)
                : null,
            }
          : {}),
        ...(nextStage === OpportunityStage.WON
          ? {
              wonLostDate: new Date(nextWonLostDate as string | Date),
              lostReason: null,
            }
          : nextStage === OpportunityStage.LOST
            ? {
                wonLostDate: nextWonLostDate
                  ? new Date(nextWonLostDate as string | Date)
                  : new Date(),
                lostReason: nextLostReason,
              }
            : {
                ...(input.wonLostDate !== undefined
                  ? {
                      wonLostDate: input.wonLostDate
                        ? new Date(input.wonLostDate)
                        : null,
                    }
                  : {}),
                ...(input.lostReason !== undefined
                  ? { lostReason: input.lostReason }
                  : {}),
              }),
      },
      include: {
        company: { select: { id: true, name: true, city: true } },
        contact: { select: { id: true, fullName: true, phone: true } },
        product: { select: { id: true, sku: true, name: true } },
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (stageChanged) {
      await tx.activity.create({
        data: {
          type: ActivityType.STAGE_CHANGE,
          subject: `Opportunity moved: ${existing.stage} → ${updated.stage}`,
          summary:
            updated.stage === OpportunityStage.WON
              ? `Deal closed WON for LKR ${Number(updated.dealValue).toLocaleString('en-LK')}.`
              : updated.stage === OpportunityStage.LOST
                ? `Deal marked LOST — ${updated.lostReason}`
                : `Stage updated to ${updated.stage} (${updated.probability}% probability).`,
          userId: user.id,
          companyId: updated.companyId,
          contactId: updated.contactId,
          opportunityId: updated.id,
        },
      });
    }

    const auditAction =
      stageChanged && updated.stage === OpportunityStage.WON
        ? 'OPPORTUNITY_WON'
        : stageChanged && updated.stage === OpportunityStage.LOST
          ? 'OPPORTUNITY_LOST'
          : stageChanged
            ? 'OPPORTUNITY_STAGE_CHANGED'
            : 'OPPORTUNITY_UPDATED';

    await recordAuditLog(
      {
        actorId: user.id,
        action: auditAction,
        entityType: 'OPPORTUNITY',
        entityId: id,
        previousState: {
          stage: existing.stage,
          dealValue: Number(existing.dealValue ?? existing.estimatedValue),
          probability: existing.probability,
          wonLostDate: existing.wonLostDate,
          lostReason: existing.lostReason,
        },
        newState: {
          stage: updated.stage,
          dealValue: Number(updated.dealValue ?? updated.estimatedValue),
          probability: updated.probability,
          weightedValue: computeWeightedValue(
            Number(updated.dealValue ?? updated.estimatedValue),
            updated.probability
          ),
          currency: 'LKR',
          wonLostDate: updated.wonLostDate,
          lostReason: updated.lostReason,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatOpportunityDto(updated);
  });
}

export async function deactivateOpportunity(
  id: string,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.opportunity.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
  }

  if (!existing.isActive) {
    return formatOpportunityDto(existing);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.opportunity.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'OPPORTUNITY_DEACTIVATED',
        entityType: 'OPPORTUNITY',
        entityId: id,
        previousState: { title: existing.title, isActive: true },
        newState: { title: existing.title, isActive: false },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatOpportunityDto(updated);
  });
}
