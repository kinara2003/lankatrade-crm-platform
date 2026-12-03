import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { recordAuditLog } from './audit.service';
import {
  CreateUserBody,
  ListUsersQuery,
  UpdateUserBody,
  UpdateUserStatusBody,
} from '../validators/user.validator';

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export async function listUsers(query: ListUsersQuery) {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  return prisma.user.findMany({
    where,
    select: USER_PUBLIC_SELECT,
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });
}

export async function createUser(
  input: CreateUserBody,
  actorId: string,
  ipAddress?: string | null
) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  return prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role,
        isActive: true,
      },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId,
        action: 'USER_CREATED',
        entityType: 'USER',
        entityId: created.id,
        newState: {
          name: created.name,
          email: created.email,
          role: created.role,
          isActive: created.isActive,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return created;
  });
}

export async function updateUser(
  id: string,
  input: UpdateUserBody,
  actorId: string,
  ipAddress?: string | null
) {
  const existing = await prisma.user.findUnique({
    where: { id },
    select: USER_PUBLIC_SELECT,
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'User not found.');
  }

  const passwordHash = input.password
    ? await bcrypt.hash(input.password, 10)
    : undefined;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId,
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: id,
        previousState: { name: existing.name, role: existing.role },
        newState: {
          name: updated.name,
          role: updated.role,
          passwordReset: Boolean(input.password),
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}

export async function updateUserStatus(
  id: string,
  input: UpdateUserStatusBody,
  actorId: string,
  ipAddress?: string | null
) {
  if (id === actorId && !input.isActive) {
    throw new AppError(
      400,
      'SELF_DEACTIVATION_FORBIDDEN',
      'Administrators cannot deactivate their own active account.'
    );
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    select: USER_PUBLIC_SELECT,
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'User not found.');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: { isActive: input.isActive },
      select: USER_PUBLIC_SELECT,
    });

    await recordAuditLog(
      {
        actorId,
        action: input.isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
        entityType: 'USER',
        entityId: id,
        previousState: { isActive: existing.isActive },
        newState: { isActive: updated.isActive },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return updated;
  });
}
