import { OpportunityStage } from '@prisma/client';
import { z } from 'zod';

export const KANBAN_STAGES = [
  OpportunityStage.QUALIFICATION,
  OpportunityStage.NEEDS_ANALYSIS,
  OpportunityStage.PROPOSAL,
  OpportunityStage.NEGOTIATION,
  OpportunityStage.WON,
  OpportunityStage.LOST,
] as const;

function isValidCalendarDateString(value: string): boolean {
  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]);
    const day = Number(isoDateMatch[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    return (
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month - 1 &&
      d.getUTCDate() === day
    );
  }
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

const optionalDateString = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  })
  .refine(
    (val) => val === undefined || val === null || isValidCalendarDateString(val),
    { message: 'Must be a valid calendar date (YYYY-MM-DD).' }
  );

export const listOpportunitiesSchema = z.object({
  query: z.object({
    stage: z.nativeEnum(OpportunityStage).optional(),
    ownerId: z.string().uuid().optional(),
    companyId: z.string().uuid().optional(),
    minLkr: z.coerce.number().min(0).optional(),
    maxLkr: z.coerce.number().min(0).optional(),
    search: z.string().trim().optional(),
    isActive: z.enum(['true', 'false', 'all']).optional().default('true'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
});

export const opportunityIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid opportunity ID'),
  }),
});

export const createOpportunitySchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(2, 'Opportunity title must be at least 2 characters')
        .max(200),
      companyId: z.string().uuid('Valid company ID is required'),
      contactId: z.string().uuid().optional().nullable(),
      productId: z.string().uuid().optional().nullable(),
      ownerId: z.string().uuid('Invalid owner ID').optional(),
      stage: z.nativeEnum(OpportunityStage).optional().default(OpportunityStage.QUALIFICATION),
      dealValue: z.coerce
        .number()
        .positive('dealValue in LKR must be greater than 0')
        .optional(),
      estimatedValue: z.coerce
        .number()
        .positive('estimatedValue in LKR must be greater than 0')
        .optional(),
      probability: z.coerce.number().int().min(0).max(100).optional(),
      currency: z.literal('LKR').optional().default('LKR'),
      expectedCloseDate: optionalDateString,
      wonLostDate: optionalDateString,
      lostReason: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable()
        .transform((val) => (val && val.length > 0 ? val : null)),
    })
    .superRefine((data, ctx) => {
      if (data.dealValue === undefined && data.estimatedValue === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dealValue'],
          message: 'A positive dealValue (LKR) is required.',
        });
      }
      if (data.stage === OpportunityStage.WON) {
        if (!data.dealValue || data.dealValue <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['dealValue'],
            message: 'WON opportunities require dealValue > 0 in LKR.',
          });
        }
        if (!data.wonLostDate) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['wonLostDate'],
            message: 'WON opportunities require wonLostDate.',
          });
        }
      }
      if (data.stage === OpportunityStage.LOST) {
        if (!data.lostReason || data.lostReason.trim().length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['lostReason'],
            message: 'LOST opportunities require a non-empty lostReason.',
          });
        }
      }
    }),
});

export const updateOpportunitySchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid opportunity ID'),
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200).optional(),
      companyId: z.string().uuid().optional(),
      contactId: z.string().uuid().optional().nullable(),
      productId: z.string().uuid().optional().nullable(),
      ownerId: z.string().uuid().optional(),
      stage: z.nativeEnum(OpportunityStage).optional(),
      dealValue: z.coerce
        .number()
        .positive('dealValue in LKR must be greater than 0')
        .optional()
        .nullable(),
      estimatedValue: z.coerce
        .number()
        .positive('estimatedValue in LKR must be greater than 0')
        .optional(),
      probability: z.coerce.number().int().min(0).max(100).optional(),
      expectedCloseDate: optionalDateString,
      wonLostDate: optionalDateString,
      lostReason: z
        .string()
        .trim()
        .max(1000)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one field must be provided for update.',
    })
    .superRefine((data, ctx) => {
      if (data.stage === OpportunityStage.WON) {
        if (data.dealValue === undefined || data.dealValue === null || data.dealValue <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['dealValue'],
            message: 'Moving stage to WON requires dealValue > 0 in LKR.',
          });
        }
        if (!data.wonLostDate) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['wonLostDate'],
            message: 'Moving stage to WON requires wonLostDate.',
          });
        }
      }
      if (data.stage === OpportunityStage.LOST) {
        if (!data.lostReason || data.lostReason.trim().length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['lostReason'],
            message: 'Moving stage to LOST requires a non-empty lostReason.',
          });
        }
      }
    }),
});

export type ListOpportunitiesQuery = z.infer<typeof listOpportunitiesSchema>['query'];
export type CreateOpportunityBody = z.infer<typeof createOpportunitySchema>['body'];
export type UpdateOpportunityBody = z.infer<typeof updateOpportunitySchema>['body'];
