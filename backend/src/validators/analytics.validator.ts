import { LeadStatus, OpportunityStage, TaskPriority } from '@prisma/client';
import { z } from 'zod';

const optionalDateStr = z
  .string()
  .trim()
  .optional()
  .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), {
    message: 'Invalid date format.',
  });

export const dashboardMetricsSchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    ownerId: z.string().uuid().optional(),
  }),
});

export const leadReportSchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    status: z.nativeEnum(LeadStatus).optional(),
    source: z.string().trim().optional(),
    ownerId: z.string().uuid().optional(),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
});

export const opportunityReportSchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    stage: z.nativeEnum(OpportunityStage).optional(),
    ownerId: z.string().uuid().optional(),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
});

export const employeeActivityReportSchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    ownerId: z.string().uuid().optional(),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
});

export const overdueTaskReportSchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    priority: z.nativeEnum(TaskPriority).optional(),
    assignedToId: z.string().uuid().optional(),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
});

export const auditLogQuerySchema = z.object({
  query: z.object({
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    entityType: z.string().trim().optional(),
    action: z.string().trim().optional(),
    actorId: z.string().uuid().optional(),
    status: z.string().trim().optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    format: z.enum(['json', 'csv']).optional().default('json'),
  }),
});

export type DashboardMetricsQuery = z.infer<typeof dashboardMetricsSchema>['query'];
export type LeadReportQuery = z.infer<typeof leadReportSchema>['query'];
export type OpportunityReportQuery = z.infer<typeof opportunityReportSchema>['query'];
export type EmployeeActivityReportQuery = z.infer<
  typeof employeeActivityReportSchema
>['query'];
export type OverdueTaskReportQuery = z.infer<typeof overdueTaskReportSchema>['query'];
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>['query'];
