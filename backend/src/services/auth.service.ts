import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { recordAuditLog } from './audit.service';
import { LoginBody } from '../validators/auth.validator';

export async function loginUser(input: LoginBody, ipAddress?: string | null) {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  // Enforce core rule: Inactive users (isActive: false) cannot log in
  if (!user.isActive) {
    await recordAuditLog({
      actorId: user.id,
      action: 'LOGIN_BLOCKED',
      entityType: 'USER',
      entityId: user.id,
      previousState: { isActive: false },
      newState: { reason: 'Inactive account attempted login' },
      ipAddress: ipAddress ?? null,
    });

    throw new AppError(
      403,
      'ACCOUNT_INACTIVE',
      'Your account has been deactivated. Contact your LankaTrade Administrator.'
    );
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const saved = await tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: user.id,
        newState: { email: user.email, role: user.role },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return saved;
  });

  const token = jwt.sign(
    { sub: updatedUser.id, role: updatedUser.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return { token, user: updatedUser };
}

export async function getCurrentUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found.');
  }

  return user;
}
