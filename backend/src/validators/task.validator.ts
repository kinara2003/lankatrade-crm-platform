import { TaskPriority, TaskStatus } from '@prisma/client';
import { z } from 'zod';

function isValidDateInput(val: string): boolean {
  const d = new Date(val);
  return !Number.isNaN(d.getTime());
}

const optionalUuid = z
  .union([z.string().uuid('Invalid UUID'), z.literal(''), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const listTasksSchema = z.object({
  query: z.object({
    view: z.enum(['my', 'team', 'overdue']).optional().default('my'),
    status: z.nativeEnum(TaskStatus).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
    overdue: z.enum(['true', 'false']).optional(),
    assignedToId: z.string().uuid().optional(),
    companyId: z.string().uuid().optional(),
    leadId: z.string().uuid().optional(),
    opportunityId: z.string().uuid().optional(),
    search: z.string().trim().optional(),
    isActive: z.enum(['true', 'false', 'all']).optional().default('true'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
});

export const taskIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid task ID'),
  }),
});

export const createTaskSchema = z.object({
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(2, 'Task title must be at least 2 characters')
        .max(200),
      description: z
        .string()
        .trim()
        .max(2000)
        .optional()
        .nullable()
        .transform((val) => (val && val.length > 0 ? val : null)),
      priority: z.nativeEnum(TaskPriority).optional().default(TaskPriority.MEDIUM),
      status: z.nativeEnum(TaskStatus).optional().default(TaskStatus.TODO),
      dueDate: z
        .string()
        .trim()
        .min(1, 'Due date is required')
        .refine(isValidDateInput, { message: 'Invalid dueDate format.' }),
      completedAt: z
        .union([z.string().trim(), z.null()])
        .optional()
        .refine(
          (val) =>
            val === undefined ||
            val === null ||
            val === '' ||
            isValidDateInput(val),
          { message: 'Invalid completedAt timestamp.' }
        ),
      assignedToId: z.string().uuid('Invalid assignee ID').optional(),
      companyId: optionalUuid,
      leadId: optionalUuid,
      opportunityId: optionalUuid,
    })
    .superRefine((data, ctx) => {
      if (data.status === TaskStatus.COMPLETED && data.completedAt === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['completedAt'],
          message: 'COMPLETED tasks cannot have completedAt set to null.',
        });
      }
    }),
});

export const updateTaskSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid task ID'),
  }),
  body: z
    .object({
      title: z.string().trim().min(2).max(200).optional(),
      description: z
        .string()
        .trim()
        .max(2000)
        .optional()
        .nullable()
        .transform((val) =>
          val === undefined ? undefined : val && val.length > 0 ? val : null
        ),
      priority: z.nativeEnum(TaskPriority).optional(),
      status: z.nativeEnum(TaskStatus).optional(),
      dueDate: z
        .string()
        .trim()
        .refine(isValidDateInput, { message: 'Invalid dueDate format.' })
        .optional(),
      completedAt: z
        .union([z.string().trim(), z.null()])
        .optional()
        .refine(
          (val) =>
            val === undefined ||
            val === null ||
            val === '' ||
            isValidDateInput(val),
          { message: 'Invalid completedAt timestamp.' }
        ),
      assignedToId: z.string().uuid().optional(),
      companyId: optionalUuid,
      leadId: optionalUuid,
      opportunityId: optionalUuid,
    })
    .refine((data) => Object.values(data).some((v) => v !== undefined), {
      message: 'At least one field must be provided for update.',
    })
    .superRefine((data, ctx) => {
      if (data.status === TaskStatus.COMPLETED && data.completedAt === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['completedAt'],
          message: 'COMPLETED tasks require a valid completedAt timestamp.',
        });
      }
    }),
});

export type ListTasksQuery = z.infer<typeof listTasksSchema>['query'];
export type CreateTaskBody = z.infer<typeof createTaskSchema>['body'];
export type UpdateTaskBody = z.infer<typeof updateTaskSchema>['body'];
