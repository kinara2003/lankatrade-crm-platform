import {
  ActivityType,
  LeadStatus,
  OpportunityStage,
  Prisma,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  ConvertLeadBody,
  CreateLeadActivityBody,
  CreateLeadBody,
  ListLeadsQuery,
  UpdateLeadBody,
} from '../validators/lead.validator';
import { recordAuditLog } from './audit.service';

function assertLeadAccess(leadOwnerId: string, user: AuthenticatedUser): void {
  if (user.role === Role.SALES_REPRESENTATIVE && leadOwnerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only access leads assigned to them.'
    );
  }
}

export async function listLeads(
  query: ListLeadsQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  const effectiveIsActive = isRep ? 'true' : query.isActive;
  const effectiveOwnerId = isRep ? user.id : query.ownerId;

  const baseWhere: Prisma.LeadWhereInput = {
    ...(effectiveOwnerId ? { ownerId: effectiveOwnerId } : {}),
    ...(effectiveIsActive !== 'all'
      ? { isActive: effectiveIsActive === 'true' }
      : {}),
    ...(query.source ? { source: query.source } : {}),
    ...(query.search
      ? {
          OR: [
            { companyName: { contains: query.search, mode: 'insensitive' } },
            { contactName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const where: Prisma.LeadWhereInput = {
    ...baseWhere,
    ...(query.status ? { status: query.status } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [leads, total, groupedCounts, sourceRows] = await Promise.all([
    prisma.lead.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
        product: { select: { id: true, sku: true, name: true, unitPrice: true, currency: true } },
        convertedCompany: { select: { id: true, name: true } },
        opportunity: { select: { id: true, title: true, stage: true } },
      },
    }),
    prisma.lead.count({ where }),
    prisma.lead.groupBy({
      by: ['status'],
      where: baseWhere,
      _count: { status: true },
    }),
    prisma.lead.findMany({
      where: isRep ? { ownerId: user.id, isActive: true } : undefined,
      distinct: ['source'],
      select: { source: true },
      orderBy: { source: 'asc' },
    }),
  ]);

  const statusCounts: Record<LeadStatus, number> = {
    NEW: 0,
    CONTACTED: 0,
    QUALIFIED: 0,
    UNQUALIFIED: 0,
    CONVERTED: 0,
  };
  for (const row of groupedCounts) {
    statusCounts[row.status] = row._count.status;
  }

  return {
    items: leads.map((l) => ({
      ...l,
      estimatedValue: Number(l.estimatedValue),
      product: l.product
        ? { ...l.product, unitPrice: Number(l.product.unitPrice) }
        : null,
    })),
    statusCounts,
    sources: sourceRows.map((s) => s.source),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getLeadById(id: string, user: AuthenticatedUser) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true, role: true } },
      product: { select: { id: true, sku: true, name: true, unitPrice: true, currency: true } },
      convertedCompany: { select: { id: true, name: true, city: true } },
      convertedContact: { select: { id: true, fullName: true, email: true, phone: true } },
      opportunity: {
        select: {
          id: true,
          title: true,
          stage: true,
          estimatedValue: true,
          dealValue: true,
          currency: true,
        },
      },
      activities: {
        orderBy: { occurredAt: 'desc' },
        include: {
          user: { select: { id: true, name: true, role: true } },
        },
      },
      tasks: {
        orderBy: { dueDate: 'asc' },
        include: {
          assignedTo: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!lead) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
  }

  assertLeadAccess(lead.ownerId, user);

  return {
    ...lead,
    estimatedValue: Number(lead.estimatedValue),
    product: lead.product
      ? { ...lead.product, unitPrice: Number(lead.product.unitPrice) }
      : null,
    opportunity: lead.opportunity
      ? {
          ...lead.opportunity,
          estimatedValue: Number(lead.opportunity.estimatedValue),
          dealValue: lead.opportunity.dealValue
            ? Number(lead.opportunity.dealValue)
            : null,
        }
      : null,
  };
}

export async function createLead(
  input: CreateLeadBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  let targetOwnerId = user.id;
  if (input.ownerId && input.ownerId !== user.id) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only Sales Managers and Administrators can assign leads to other users.'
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

  if (input.productId) {
    const product = await prisma.product.findUnique({
      where: { id: input.productId },
      select: { id: true, isActive: true },
    });
    if (!product || !product.isActive) {
      throw new AppError(400, 'INVALID_PRODUCT', 'Selected product is inactive or missing.');
    }
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        companyName: input.companyName,
        contactName: input.contactName,
        email: input.email ?? null,
        phone: input.phone,
        source: input.source,
        estimatedValue: input.estimatedValue,
        currency: 'LKR',
        status: LeadStatus.NEW,
        ownerId: targetOwnerId,
        productId: input.productId ?? null,
        isActive: true,
      },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'LEAD_CREATED',
        entityType: 'LEAD',
        entityId: created.id,
        newState: {
          companyName: created.companyName,
          status: created.status,
          estimatedValue: Number(created.estimatedValue),
          currency: created.currency,
          ownerId: created.ownerId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return {
      ...created,
      estimatedValue: Number(created.estimatedValue),
    };
  });
}

export async function updateLead(
  id: string,
  input: UpdateLeadBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
  }

  assertLeadAccess(existing.ownerId, user);

  if (!existing.isActive) {
    throw new AppError(400, 'LEAD_INACTIVE', 'Cannot modify a deactivated lead.');
  }

  // Assignment/reassignment strictly restricted to SALES_MANAGER and ADMIN
  if (input.ownerId && input.ownerId !== existing.ownerId) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only Sales Managers and Administrators can reassign leads.'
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

  // Enforce conversion gate: CONVERTED can only happen via POST /api/leads/:id/convert
  if (input.status !== undefined) {
    if (input.status === LeadStatus.CONVERTED) {
      throw new AppError(
        400,
        'CONVERSION_ENDPOINT_REQUIRED',
        'Lead status cannot be set to CONVERTED directly. Use POST /api/leads/:id/convert.'
      );
    }
    if (existing.status === LeadStatus.CONVERTED) {
      throw new AppError(
        400,
        'LEAD_ALREADY_CONVERTED',
        'Converted leads cannot be reverted to an open lead status.'
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id },
      data: {
        ...(input.companyName !== undefined ? { companyName: input.companyName } : {}),
        ...(input.contactName !== undefined ? { contactName: input.contactName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.source !== undefined ? { source: input.source } : {}),
        ...(input.estimatedValue !== undefined
          ? { estimatedValue: input.estimatedValue }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.productId !== undefined ? { productId: input.productId } : {}),
        ...(input.ownerId !== undefined ? { ownerId: input.ownerId } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (input.status !== undefined && input.status !== existing.status) {
      await tx.activity.create({
        data: {
          type: ActivityType.STAGE_CHANGE,
          subject: `Lead status updated: ${existing.status} → ${updated.status}`,
          summary: `Status changed from ${existing.status} to ${updated.status}.`,
          userId: user.id,
          leadId: id,
        },
      });
    }

    await recordAuditLog(
      {
        actorId: user.id,
        action:
          input.ownerId && input.ownerId !== existing.ownerId
            ? 'LEAD_REASSIGNED'
            : input.status && input.status !== existing.status
              ? 'LEAD_STATUS_CHANGED'
              : 'LEAD_UPDATED',
        entityType: 'LEAD',
        entityId: id,
        previousState: {
          status: existing.status,
          ownerId: existing.ownerId,
          estimatedValue: Number(existing.estimatedValue),
        },
        newState: {
          status: updated.status,
          ownerId: updated.ownerId,
          estimatedValue: Number(updated.estimatedValue),
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return {
      ...updated,
      estimatedValue: Number(updated.estimatedValue),
    };
  });
}

/**
 * Atomically converts a QUALIFIED lead into a Company/Contact (or links an existing
 * active Company), creates a linked Opportunity in QUALIFICATION stage (LKR),
 * marks the Lead CONVERTED, logs a CONVERSION Activity, and records an AuditLog entry.
 */
export async function convertLead(
  id: string,
  input: ConvertLeadBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({
      where: { id },
      include: { opportunity: { select: { id: true } } },
    });

    if (!lead) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }

    assertLeadAccess(lead.ownerId, user);

    if (!lead.isActive) {
      throw new AppError(400, 'LEAD_INACTIVE', 'Cannot convert a deactivated lead.');
    }

    // Strict business rule: Only QUALIFIED leads can be converted
    if (lead.status !== LeadStatus.QUALIFIED) {
      throw new AppError(
        400,
        'LEAD_NOT_QUALIFIED',
        `Only QUALIFIED leads can be converted to Opportunities. Current status: ${lead.status}.`
      );
    }

    if (lead.opportunity) {
      throw new AppError(
        400,
        'LEAD_ALREADY_CONVERTED',
        'This lead already has a linked Opportunity.'
      );
    }

    let companyId: string;
    let contactId: string | null = null;

    if (input.existingCompanyId) {
      const existingCompany = await tx.company.findUnique({
        where: { id: input.existingCompanyId },
        include: {
          contacts: {
            where: { isActive: true },
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          },
        },
      });

      if (!existingCompany || !existingCompany.isActive) {
        throw new AppError(
          400,
          'INVALID_COMPANY',
          'Selected existing company was not found or is inactive.'
        );
      }

      if (
        user.role === Role.SALES_REPRESENTATIVE &&
        existingCompany.ownerId !== user.id
      ) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Sales Representatives can only link to companies assigned to them.'
        );
      }

      companyId = existingCompany.id;

      const matchedContact = lead.email
        ? existingCompany.contacts.find(
            (c) => c.email?.toLowerCase() === lead.email?.toLowerCase()
          )
        : existingCompany.contacts[0];

      if (matchedContact) {
        contactId = matchedContact.id;
      } else {
        const createdContact = await tx.contact.create({
          data: {
            companyId,
            fullName: lead.contactName,
            email: lead.email,
            phone: lead.phone,
            isPrimary: existingCompany.contacts.length === 0,
            isActive: true,
          },
        });
        contactId = createdContact.id;
      }
    } else {
      const duplicateCompany = await tx.company.findFirst({
        where: { name: { equals: lead.companyName.trim(), mode: 'insensitive' } },
        select: { id: true, name: true },
      });

      if (duplicateCompany) {
        throw new AppError(
          400,
          'COMPANY_EXISTS_LINK_REQUIRED',
          `A company named "${duplicateCompany.name}" already exists. Select it as an existing company to convert.`
        );
      }

      const createdCompany = await tx.company.create({
        data: {
          name: lead.companyName,
          industry: input.industry || 'Wholesale & Distribution',
          phone: lead.phone,
          city: input.city ?? null,
          ownerId: lead.ownerId,
          isActive: true,
        },
      });
      companyId = createdCompany.id;

      const createdContact = await tx.contact.create({
        data: {
          companyId,
          fullName: lead.contactName,
          email: lead.email,
          phone: lead.phone,
          isPrimary: true,
          isActive: true,
        },
      });
      contactId = createdContact.id;
    }

    const oppEstimatedValue =
      input.estimatedValue !== undefined
        ? input.estimatedValue
        : Number(lead.estimatedValue) > 0
          ? Number(lead.estimatedValue)
          : 1;

    const opportunity = await tx.opportunity.create({
      data: {
        title: input.opportunityTitle || `${lead.companyName} — Wholesale Opportunity`,
        companyId,
        contactId,
        leadId: lead.id,
        productId: lead.productId,
        ownerId: lead.ownerId,
        stage: OpportunityStage.QUALIFICATION,
        estimatedValue: oppEstimatedValue,
        dealValue: oppEstimatedValue,
        probability: 20,
        currency: 'LKR',
        expectedCloseDate: input.expectedCloseDate
          ? new Date(input.expectedCloseDate)
          : null,
        isActive: true,
      },
      include: {
        company: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
      },
    });

    const convertedAt = new Date();
    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: LeadStatus.CONVERTED,
        convertedCompanyId: companyId,
        convertedContactId: contactId,
        convertedAt,
      },
    });

    await tx.activity.create({
      data: {
        type: ActivityType.CONVERSION,
        subject: `Lead converted to Opportunity: ${opportunity.title}`,
        summary: `Converted QUALIFIED lead "${lead.companyName}" into Opportunity in QUALIFICATION stage (LKR ${oppEstimatedValue.toLocaleString('en-LK')}).`,
        occurredAt: convertedAt,
        userId: user.id,
        companyId,
        contactId,
        leadId: lead.id,
        opportunityId: opportunity.id,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'LEAD_CONVERTED',
        entityType: 'LEAD',
        entityId: lead.id,
        previousState: { status: LeadStatus.QUALIFIED },
        newState: {
          status: LeadStatus.CONVERTED,
          opportunityId: opportunity.id,
          companyId,
          contactId,
          stage: OpportunityStage.QUALIFICATION,
          estimatedValue: oppEstimatedValue,
          currency: 'LKR',
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return {
      lead: {
        ...updatedLead,
        estimatedValue: Number(updatedLead.estimatedValue),
      },
      opportunity: {
        ...opportunity,
        estimatedValue: Number(opportunity.estimatedValue),
      },
    };
  });
}

export async function addLeadActivity(
  id: string,
  input: CreateLeadActivityBody,
  user: AuthenticatedUser
) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    select: { id: true, ownerId: true, convertedCompanyId: true, convertedContactId: true },
  });

  if (!lead) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
  }

  assertLeadAccess(lead.ownerId, user);

  return prisma.activity.create({
    data: {
      type: input.type,
      subject: input.subject,
      summary: input.summary ?? null,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      userId: user.id,
      leadId: lead.id,
      companyId: lead.convertedCompanyId,
      contactId: lead.convertedContactId,
    },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });
}

export async function deactivateLead(
  id: string,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
  }

  if (!existing.isActive) {
    return { ...existing, estimatedValue: Number(existing.estimatedValue) };
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.lead.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'LEAD_DEACTIVATED',
        entityType: 'LEAD',
        entityId: id,
        previousState: { companyName: existing.companyName, isActive: true },
        newState: { companyName: existing.companyName, isActive: false },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return {
      ...updated,
      estimatedValue: Number(updated.estimatedValue),
    };
  });
}
