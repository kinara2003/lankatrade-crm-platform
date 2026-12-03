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

export const listContactsSchema = z.object({
  query: z.object({
    companyId: z.string().uuid().optional(),
    search: z.string().trim().optional(),
    isActive: z.enum(['true', 'false', 'all']).optional().default('true'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

export const contactIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid contact ID'),
  }),
});

export const createContactSchema = z.object({
  body: z.object({
    companyId: z.string().uuid('Valid company ID is required'),
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    jobTitle: z
      .string()
      .trim()
      .max(100)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    email: optionalEmailField,
    phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
    isPrimary: z.boolean().optional().default(false),
  }),
});

export const updateContactSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid contact ID'),
  }),
  body: z
    .object({
      fullName: z.string().trim().min(2).max(120).optional(),
      jobTitle: z
        .string()
        .trim()
        .max(100)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
      email: optionalEmailField,
      phone: z.string().trim().min(6).max(30).optional(),
      isPrimary: z.boolean().optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one field must be provided for update.',
    }),
});

export type ListContactsQuery = z.infer<typeof listContactsSchema>['query'];
export type CreateContactBody = z.infer<typeof createContactSchema>['body'];
export type UpdateContactBody = z.infer<typeof updateContactSchema>['body'];
