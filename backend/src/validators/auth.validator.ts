import { z } from 'zod';

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const logoutSchema = z.object({
  body: z.object({}).strict().optional().default({}),
});

export type LoginBody = z.infer<typeof loginSchema>['body'];
