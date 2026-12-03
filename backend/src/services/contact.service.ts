import { Prisma, Role } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  CreateContactBody,
  ListContactsQuery,
  UpdateContactBody,
} from '../validators/contact.validator';
import { recordAuditLog } from './audit.service';

async function assertNoDuplicateContactEmail(
  companyId: string,
  email?: string | null,
  excludeId?: string
): Promise<void> {
  if (!email) return;

  const existing = await prisma.contact.findFirst({
    where: {
      companyId,
      email: { equals: email.trim().toLowerCase(), mode: 'insensitive' },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, fullName: true, email: true },
  });

  if (existing) {
    throw new AppError(
      409,
      'CONTACT_DUPLICATE',
      `A contact with email "${email}" already exists for this company (${existing.fullName}).`
    );
  }
}

export async function listContacts(
  query: ListContactsQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  const effectiveIsActive = isRep ? 'true' : query.isActive;

  const where: Prisma.ContactWhereInput = {
    ...(query.companyId ? { companyId: query.companyId } : {}),
    ...(effectiveIsActive !== 'all'
      ? { isActive: effectiveIsActive === 'true' }
      : {}),
    ...(isRep
      ? { company: { ownerId: user.id, isActive: true } }
      : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
            { jobTitle: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: [{ isActive: 'desc' }, { isPrimary: 'desc' }, { fullName: 'asc' }],
      include: {
        company: {
          select: { id: true, name: true, city: true, ownerId: true, isActive: true },
        },
      },
    }),
    prisma.contact.count({ where }),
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

export async function createContact(
  input: CreateContactBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const company = await prisma.company.findUnique({
    where: { id: input.companyId },
    select: { id: true, ownerId: true, isActive: true, name: true },
  });

  if (!company) {
    throw new AppError(404, 'NOT_FOUND', 'Parent company not found.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && company.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only add contacts to their assigned companies.'
    );
  }

  if (!company.isActive) {
    throw new AppError(
      400,
      'COMPANY_INACTIVE',
      'Cannot add contacts to a deactivated company.'
    );
  }

  await assertNoDuplicateContactEmail(input.companyId, input.email);

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.contact.updateMany({
        where: { companyId: input.companyId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    const created = await tx.contact.create({
      data: {
        companyId: input.companyId,
        fullName: input.fullName,
        jobTitle: input.jobTitle ?? null,
        email: input.email ?? null,
        phone: input.phone,
        isPrimary: input.isPrimary ?? false,
        isActive: true,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'CONTACT_CREATED',
        entityType: 'CONTACT',
        entityId: created.id,
        newState: {
          companyId: created.companyId,
          fullName: created.fullName,
          email: created.email,
          isPrimary: created.isPrimary,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return created;
  });
}

export async function updateContact(
  id: string,
  input: UpdateContactBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.contact.findUnique({
    where: { id },
    include: { company: { select: { ownerId: true } } },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && existing.company.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only update contacts for their assigned companies.'
    );
  }

  await assertNoDuplicateContactEmail(
    existing.companyId,
    input.email === undefined ? undefined : input.email,
    id
  );

  return prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.contact.updateMany({
        where: { companyId: existing.companyId, id: { not: id }, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    const updated = await tx.contact.update({
      where: { id },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'CONTACT_UPDATED',
        entityType: 'CONTACT',
        entityId: id,
        previousState: {
          fullName: existing.fullName,
          email: existing.email,
          isPrimary: existing.isPrimary,
        },
        newState: {
          fullName: updated.fullName,
          email: updated.email,
          isPrimary: updated.isPrimary,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}

export async function deactivateContact(
  id: string,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.contact.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
  }

  if (!existing.isActive) {
    return existing;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.contact.update({
      where: { id },
      data: { isActive: false, isPrimary: false },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'CONTACT_DEACTIVATED',
        entityType: 'CONTACT',
        entityId: id,
        previousState: { fullName: existing.fullName, isActive: true },
        newState: { fullName: existing.fullName, isActive: false },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}
