import { ActivityType, LeadStatus } from '@prisma/client';
import { z } from 'zod';

const optionalEmailField = z
  .union([
    z.string().trim().email('Invalid email address').toLowerCase(),
    z.literal(''),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const listLeadsSchema = z.object({
  query: z.object({
    status: z.nativeEnum(LeadStatus).optional(),
    source: z.string().trim().optional(),
    ownerId: z.string().uuid().optional(),
    search: z.string().trim().optional(),
    isActive: z.enum(['true', 'false', 'all']).optional().default('true'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  }),
});

export const leadIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid lead ID'),
  }),
});

export const createLeadSchema = z.object({
  body: z.object({
    companyName: z
      .string()
      .trim()
      .min(2, 'Company name must be at least 2 characters')
      .max(200),
    contactName: z
      .string()
      .trim()
      .min(2, 'Contact name must be at least 2 characters')
      .max(120),
    email: optionalEmailField,
    phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
    source: z.string().trim().min(2, 'Lead source is required').max(80),
    estimatedValue: z.coerce
      .number()
      .min(0, 'Estimated value in LKR cannot be negative')
      .default(0),
    currency: z.literal('LKR').optional().default('LKR'),
    productId: z.string().uuid().optional().nullable(),
    ownerId: z.string().uuid('Invalid owner ID').optional(),
  }),
});

export const updateLeadSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid lead ID'),
  }),
  body: z
    .object({
      companyName: z.string().trim().min(2).max(200).optional(),
      contactName: z.string().trim().min(2).max(120).optional(),
      email: optionalEmailField,
      phone: z.string().trim().min(6).max(30).optional(),
      source: z.string().trim().min(2).max(80).optional(),
      estimatedValue: z.coerce.number().min(0).optional(),
      status: z.nativeEnum(LeadStatus).optional(),
      productId: z.string().uuid().optional().nullable(),
      ownerId: z.string().uuid('Invalid owner ID').optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one field must be provided for update.',
    }),
});

export const convertLeadSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid lead ID'),
  }),
  body: z.object({
    existingCompanyId: z.string().uuid('Invalid existing company ID').optional().nullable(),
    industry: z.string().trim().min(2).max(100).optional(),
    city: z
      .string()
      .trim()
      .max(100)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    opportunityTitle: z
      .string()
      .trim()
      .min(2, 'Opportunity title must be at least 2 characters')
      .max(200)
      .optional(),
    estimatedValue: z.coerce
      .number()
      .positive('Opportunity estimated value in LKR must be greater than 0')
      .optional(),
    expectedCloseDate: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  }),
});

export const createLeadActivitySchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid lead ID'),
  }),
  body: z.object({
    type: z.enum([
      ActivityType.CALL,
      ActivityType.EMAIL,
      ActivityType.MEETING,
      ActivityType.NOTE,
    ]),
    subject: z.string().trim().min(2, 'Subject is required').max(200),
    summary: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    occurredAt: z.string().datetime().optional(),
  }),
});

export type ListLeadsQuery = z.infer<typeof listLeadsSchema>['query'];
export type CreateLeadBody = z.infer<typeof createLeadSchema>['body'];
export type UpdateLeadBody = z.infer<typeof updateLeadSchema>['body'];
export type ConvertLeadBody = z.infer<typeof convertLeadSchema>['body'];
export type CreateLeadActivityBody = z.infer<typeof createLeadActivitySchema>['body'];
