import { ActivityType } from '@prisma/client';
import { z } from 'zod';

const LOGGABLE_ACTIVITY_TYPES = [
  ActivityType.CALL,
  ActivityType.EMAIL,
  ActivityType.MEETING,
  ActivityType.NOTE,
  ActivityType.FOLLOW_UP,
] as const;

const optionalUuid = z
  .union([z.string().uuid('Invalid UUID'), z.literal(''), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const listActivitiesSchema = z.object({
  query: z.object({
    type: z.nativeEnum(ActivityType).optional(),
    userId: z.string().uuid().optional(),
    companyId: z.string().uuid().optional(),
    leadId: z.string().uuid().optional(),
    opportunityId: z.string().uuid().optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
});

export const createActivitySchema = z.object({
  body: z
    .object({
      type: z.enum(LOGGABLE_ACTIVITY_TYPES),
      subject: z.string().trim().min(2, 'Subject is required').max(200),
      summary: z
        .string()
        .trim()
        .max(2000)
        .optional()
        .nullable()
        .transform((val) => (val && val.length > 0 ? val : null)),
      occurredAt: z
        .string()
        .trim()
        .optional()
        .refine(
          (val) => !val || !Number.isNaN(new Date(val).getTime()),
          { message: 'Invalid occurredAt timestamp.' }
        ),
      companyId: optionalUuid,
      contactId: optionalUuid,
      leadId: optionalUuid,
      opportunityId: optionalUuid,
    })
    .superRefine((data, ctx) => {
      if (!data.companyId && !data.leadId && !data.opportunityId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['companyId'],
          message: 'Activity must link to a companyId, leadId, or opportunityId.',
        });
      }
    }),
});

export type ListActivitiesQuery = z.infer<typeof listActivitiesSchema>['query'];
export type CreateActivityBody = z.infer<typeof createActivitySchema>['body'];
