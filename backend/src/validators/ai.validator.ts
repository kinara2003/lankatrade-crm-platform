import { z } from 'zod';

export const generateAssistSchema = z.object({
  body: z.object({
    targetType: z.enum(['LEAD', 'OPPORTUNITY']),
    targetId: z.string().uuid('Invalid target ID'),
    tone: z
      .enum(['PROFESSIONAL', 'CONCISE', 'EXECUTIVE'])
      .optional()
      .default('PROFESSIONAL'),
  }),
});

export const approveAndLogDraftSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid draft ID'),
  }),
  body: z.object({
    subject: z.string().trim().min(2, 'Email subject is required').max(255),
    body: z.string().trim().min(10, 'Email draft body is required').max(5000),
  }),
});

export type GenerateAssistBody = z.infer<typeof generateAssistSchema>['body'];
export type ApproveAndLogDraftBody = z.infer<typeof approveAndLogDraftSchema>['body'];
