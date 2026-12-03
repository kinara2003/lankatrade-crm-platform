import { Role } from '@prisma/client';
import { z } from 'zod';

export const listUsersSchema = z.object({
  query: z.object({
    role: z.nativeEnum(Role).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
    search: z.string().trim().optional(),
  }),
});

export const createUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(100),
    role: z.nativeEnum(Role),
  }),
});

export const updateUserSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      role: z.nativeEnum(Role).optional(),
      password: z.string().min(8).max(100).optional(),
    })
    .refine(
      (data) =>
        data.name !== undefined ||
        data.role !== undefined ||
        data.password !== undefined,
      { message: 'At least one field (name, role, or password) must be provided.' }
    ),
});

export const updateUserStatusSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid user ID'),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

export type ListUsersQuery = z.infer<typeof listUsersSchema>['query'];
export type CreateUserBody = z.infer<typeof createUserSchema>['body'];
export type UpdateUserBody = z.infer<typeof updateUserSchema>['body'];
export type UpdateUserStatusBody = z.infer<typeof updateUserStatusSchema>['body'];
