import { z } from 'zod';

export const listCompaniesSchema = z.object({
  query: z.object({
    search: z.string().trim().optional(),
    industry: z.string().trim().optional(),
    isActive: z.enum(['true', 'false', 'all']).optional().default('true'),
    ownerId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  }),
});

export const companyIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid company ID'),
  }),
});

export const createCompanySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(200),
    industry: z.string().trim().min(2, 'Industry is required').max(100),
    registrationNo: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
    address: z
      .string()
      .trim()
      .max(255)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    city: z
      .string()
      .trim()
      .max(100)
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    ownerId: z.string().uuid('Invalid owner ID').optional(),
  }),
});

export const updateCompanySchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid company ID'),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(200).optional(),
      industry: z.string().trim().min(2).max(100).optional(),
      registrationNo: z
        .string()
        .trim()
        .max(60)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
      phone: z.string().trim().min(6).max(30).optional(),
      address: z
        .string()
        .trim()
        .max(255)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
      city: z
        .string()
        .trim()
        .max(100)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
      ownerId: z.string().uuid('Invalid owner ID').optional(),
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one field must be provided for update.',
    }),
});

export type ListCompaniesQuery = z.infer<typeof listCompaniesSchema>['query'];
export type CreateCompanyBody = z.infer<typeof createCompanySchema>['body'];
export type UpdateCompanyBody = z.infer<typeof updateCompanySchema>['body'];
