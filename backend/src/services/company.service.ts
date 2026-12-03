import { OpportunityStage, Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  CreateCompanyBody,
  ListCompaniesQuery,
  UpdateCompanyBody,
} from '../validators/company.validator';
import { recordAuditLog } from './audit.service';

export interface CompanyHistoryEvent {
  id: string;
  kind: 'ACTIVITY' | 'OPPORTUNITY' | 'TASK' | 'LEAD' | 'CONTACT';
  title: string;
  subtitle: string;
  timestamp: string;
  badge: string;
  actorName?: string | null;
  amountLkr?: number | null;
}

async function assertNoDuplicateCompany(
  name?: string,
  registrationNo?: string | null,
  excludeId?: string
): Promise<void> {
  const checks: Prisma.CompanyWhereInput[] = [];

  if (name) {
    checks.push({
      name: { equals: name.trim(), mode: 'insensitive' },
    });
  }

  if (registrationNo) {
    checks.push({
      registrationNo: { equals: registrationNo.trim(), mode: 'insensitive' },
    });
  }

  if (checks.length === 0) return;

  const duplicate = await prisma.company.findFirst({
    where: {
      OR: checks,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, name: true, registrationNo: true },
  });

  if (duplicate) {
    const matchedReg =
      registrationNo &&
      duplicate.registrationNo &&
      duplicate.registrationNo.toLowerCase() === registrationNo.trim().toLowerCase();

    throw new AppError(
      409,
      'COMPANY_DUPLICATE',
      matchedReg
        ? `A company with Business Registration No. "${registrationNo}" already exists.`
        : `A company named "${duplicate.name}" already exists.`
    );
  }
}

function assertCompanyAccess(
  companyOwnerId: string,
  user: AuthenticatedUser
): void {
  if (user.role === Role.SALES_REPRESENTATIVE && companyOwnerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only access companies assigned to them.'
    );
  }
}

export async function listCompanies(
  query: ListCompaniesQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;

  // Reps are restricted to their own active companies
  const effectiveIsActive = isRep ? 'true' : query.isActive;
  const effectiveOwnerId = isRep ? user.id : query.ownerId;

  const where: Prisma.CompanyWhereInput = {
    ...(effectiveOwnerId ? { ownerId: effectiveOwnerId } : {}),
    ...(effectiveIsActive !== 'all'
      ? { isActive: effectiveIsActive === 'true' }
      : {}),
    ...(query.industry ? { industry: query.industry } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { registrationNo: { contains: query.search, mode: 'insensitive' } },
            { city: { contains: query.search, mode: 'insensitive' } },
            {
              contacts: {
                some: {
                  isActive: true,
                  OR: [
                    { fullName: { contains: query.search, mode: 'insensitive' } },
                    { email: { contains: query.search, mode: 'insensitive' } },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [companies, total, industryRows] = await Promise.all([
    prisma.company.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
        contacts: {
          where: { isActive: true },
          orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }],
          select: {
            id: true,
            fullName: true,
            jobTitle: true,
            email: true,
            phone: true,
            isPrimary: true,
          },
        },
        opportunities: {
          where: { isActive: true },
          select: {
            id: true,
            stage: true,
            estimatedValue: true,
            dealValue: true,
          },
        },
      },
    }),
    prisma.company.count({ where }),
    prisma.company.findMany({
      where: isRep ? { ownerId: user.id, isActive: true } : undefined,
      distinct: ['industry'],
      select: { industry: true },
      orderBy: { industry: 'asc' },
    }),
  ]);

  const items = companies.map((c) => {
    const primaryContact = c.contacts.find((ct) => ct.isPrimary) ?? c.contacts[0] ?? null;
    const activeOpportunitiesCount = c.opportunities.filter(
      (opp) => opp.stage !== OpportunityStage.WON && opp.stage !== OpportunityStage.LOST
    ).length;
    const wonRevenueLkr = c.opportunities
      .filter((opp) => opp.stage === OpportunityStage.WON)
      .reduce((sum, opp) => sum + Number(opp.dealValue ?? opp.estimatedValue), 0);

    return {
      id: c.id,
      name: c.name,
      industry: c.industry,
      registrationNo: c.registrationNo,
      phone: c.phone,
      address: c.address,
      city: c.city,
      ownerId: c.ownerId,
      owner: c.owner,
      isActive: c.isActive,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      contactsCount: c.contacts.length,
      primaryContact,
      activeOpportunitiesCount,
      wonRevenueLkr,
    };
  });

  return {
    items,
    industries: industryRows.map((r) => r.industry),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getCompanyById(id: string, user: AuthenticatedUser) {
  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, role: true } },
      contacts: {
        orderBy: [{ isActive: 'desc' }, { isPrimary: 'desc' }, { fullName: 'asc' }],
      },
      opportunities: {
        orderBy: { createdAt: 'desc' },
        include: {
          owner: { select: { id: true, name: true } },
          product: { select: { id: true, sku: true, name: true } },
        },
      },
      tasks: {
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        include: {
          assignedTo: { select: { id: true, name: true } },
        },
      },
      convertedLeads: {
        orderBy: { convertedAt: 'desc' },
        select: {
          id: true,
          contactName: true,
          source: true,
          estimatedValue: true,
          currency: true,
          convertedAt: true,
          owner: { select: { id: true, name: true } },
        },
      },
      activities: {
        orderBy: { occurredAt: 'desc' },
        include: {
          user: { select: { id: true, name: true } },
          contact: { select: { id: true, fullName: true } },
        },
      },
    },
  });

  if (!company) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found.');
  }

  assertCompanyAccess(company.ownerId, user);

  const history = buildCompanyHistoryTimeline(company);

  const openPipelineLkr = company.opportunities
    .filter(
      (o) =>
        o.isActive &&
        o.stage !== OpportunityStage.WON &&
        o.stage !== OpportunityStage.LOST
    )
    .reduce((sum, o) => sum + Number(o.estimatedValue), 0);

  const wonRevenueLkr = company.opportunities
    .filter((o) => o.isActive && o.stage === OpportunityStage.WON)
    .reduce((sum, o) => sum + Number(o.dealValue ?? o.estimatedValue), 0);

  return {
    ...company,
    metrics: {
      openPipelineLkr,
      wonRevenueLkr,
      activeContactsCount: company.contacts.filter((c) => c.isActive).length,
      openTasksCount: company.tasks.filter(
        (t) =>
          t.status === 'TODO' ||
          t.status === 'PENDING' ||
          t.status === 'IN_PROGRESS'
      ).length,
    },
    history,
  };
}

function buildCompanyHistoryTimeline(company: {
  contacts: Array<{
    id: string;
    fullName: string;
    jobTitle: string | null;
    isActive: boolean;
    createdAt: Date;
  }>;
  convertedLeads: Array<{
    id: string;
    contactName: string;
    source: string;
    estimatedValue: Prisma.Decimal;
    convertedAt: Date | null;
    owner: { name: string };
  }>;
  opportunities: Array<{
    id: string;
    title: string;
    stage: OpportunityStage;
    estimatedValue: Prisma.Decimal;
    dealValue: Prisma.Decimal | null;
    wonLostDate: Date | null;
    lostReason: string | null;
    createdAt: Date;
    updatedAt: Date;
    owner: { name: string };
  }>;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueDate: Date;
    completedAt: Date | null;
    createdAt: Date;
    assignedTo: { name: string };
  }>;
  activities: Array<{
    id: string;
    type: string;
    subject: string;
    summary: string | null;
    occurredAt: Date;
    user: { name: string };
  }>;
}): CompanyHistoryEvent[] {
  const events: CompanyHistoryEvent[] = [];

  for (const act of company.activities) {
    events.push({
      id: `activity-${act.id}`,
      kind: 'ACTIVITY',
      title: act.subject,
      subtitle: act.summary || `Logged ${act.type.toLowerCase()}`,
      timestamp: act.occurredAt.toISOString(),
      badge: act.type,
      actorName: act.user.name,
    });
  }

  for (const opp of company.opportunities) {
    const amount = Number(opp.dealValue ?? opp.estimatedValue);
    const ts = opp.wonLostDate ?? opp.updatedAt ?? opp.createdAt;
    events.push({
      id: `opp-${opp.id}`,
      kind: 'OPPORTUNITY',
      title: opp.title,
      subtitle:
        opp.stage === OpportunityStage.LOST && opp.lostReason
          ? `Closed LOST — ${opp.lostReason}`
          : `Opportunity stage: ${opp.stage}`,
      timestamp: ts.toISOString(),
      badge: opp.stage,
      actorName: opp.owner.name,
      amountLkr: amount,
    });
  }

  for (const task of company.tasks) {
    const ts = task.completedAt ?? task.dueDate ?? task.createdAt;
    events.push({
      id: `task-${task.id}`,
      kind: 'TASK',
      title: task.title,
      subtitle:
        task.status === 'COMPLETED' && task.completedAt
          ? `Completed at ${task.completedAt.toISOString().slice(0, 16).replace('T', ' ')}`
          : `Due ${task.dueDate.toISOString().slice(0, 10)}`,
      timestamp: ts.toISOString(),
      badge: task.status,
      actorName: task.assignedTo.name,
    });
  }

  for (const lead of company.convertedLeads) {
    if (lead.convertedAt) {
      events.push({
        id: `lead-${lead.id}`,
        kind: 'LEAD',
        title: `Lead Converted (${lead.source})`,
        subtitle: `Converted inquiry from ${lead.contactName}`,
        timestamp: lead.convertedAt.toISOString(),
        badge: 'CONVERTED',
        actorName: lead.owner.name,
        amountLkr: Number(lead.estimatedValue),
      });
    }
  }

  for (const contact of company.contacts) {
    events.push({
      id: `contact-${contact.id}`,
      kind: 'CONTACT',
      title: `Contact Added: ${contact.fullName}`,
      subtitle: contact.jobTitle || 'Company Contact',
      timestamp: contact.createdAt.toISOString(),
      badge: contact.isActive ? 'ACTIVE' : 'INACTIVE',
    });
  }

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export async function getCompanyHistory(id: string, user: AuthenticatedUser) {
  const detail = await getCompanyById(id, user);
  return detail.history;
}

export async function createCompany(
  input: CreateCompanyBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  await assertNoDuplicateCompany(input.name, input.registrationNo);

  let targetOwnerId = user.id;
  if (input.ownerId && input.ownerId !== user.id) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives cannot assign companies to other users.'
      );
    }
    const owner = await prisma.user.findUnique({
      where: { id: input.ownerId },
      select: { id: true, isActive: true },
    });
    if (!owner || !owner.isActive) {
      throw new AppError(400, 'INVALID_OWNER', 'Assigned owner must be an active user.');
    }
    targetOwnerId = input.ownerId;
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.company.create({
      data: {
        name: input.name,
        industry: input.industry,
        registrationNo: input.registrationNo ?? null,
        phone: input.phone,
        address: input.address ?? null,
        city: input.city ?? null,
        ownerId: targetOwnerId,
        isActive: true,
      },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'COMPANY_CREATED',
        entityType: 'COMPANY',
        entityId: created.id,
        newState: {
          name: created.name,
          industry: created.industry,
          registrationNo: created.registrationNo,
          ownerId: created.ownerId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return created;
  });
}

export async function updateCompany(
  id: string,
  input: UpdateCompanyBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.company.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found.');
  }

  assertCompanyAccess(existing.ownerId, user);

  if (input.ownerId && input.ownerId !== existing.ownerId) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives cannot reassign company ownership.'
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

  await assertNoDuplicateCompany(
    input.name,
    input.registrationNo === undefined ? undefined : input.registrationNo,
    id
  );

  return prisma.$transaction(async (tx) => {
    const updated = await tx.company.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.industry !== undefined ? { industry: input.industry } : {}),
        ...(input.registrationNo !== undefined
          ? { registrationNo: input.registrationNo }
          : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'COMPANY_UPDATED',
        entityType: 'COMPANY',
        entityId: id,
        previousState: {
          name: existing.name,
          industry: existing.industry,
          registrationNo: existing.registrationNo,
          ownerId: existing.ownerId,
        },
        newState: {
          name: updated.name,
          industry: updated.industry,
          registrationNo: updated.registrationNo,
          ownerId: updated.ownerId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}

export async function deactivateCompany(
  id: string,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.company.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found.');
  }

  if (!existing.isActive) {
    return existing;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.company.update({
      where: { id },
      data: { isActive: false },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'COMPANY_DEACTIVATED',
        entityType: 'COMPANY',
        entityId: id,
        previousState: { name: existing.name, isActive: true },
        newState: { name: existing.name, isActive: false },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}
