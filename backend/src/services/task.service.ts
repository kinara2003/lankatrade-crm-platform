import { Prisma, Role, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import {
  CreateTaskBody,
  ListTasksQuery,
  UpdateTaskBody,
} from '../validators/task.validator';
import { recordAuditLog } from './audit.service';

const OPEN_TASK_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
];

export function computeIsOverdue(task: {
  status: TaskStatus;
  dueDate: Date;
}): boolean {
  return (
    OPEN_TASK_STATUSES.includes(task.status) &&
    task.dueDate.getTime() < Date.now()
  );
}

function formatTaskDto<
  T extends {
    status: TaskStatus;
    dueDate: Date;
    completedAt: Date | null;
  },
>(task: T) {
  return {
    ...task,
    isOverdue: computeIsOverdue(task),
  };
}

async function assertLinkedEntityAccess(
  links: {
    companyId?: string | null;
    leadId?: string | null;
    opportunityId?: string | null;
  },
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;

  if (links.companyId) {
    const comp = await prisma.company.findUnique({
      where: { id: links.companyId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!comp || !comp.isActive) {
      throw new AppError(400, 'INVALID_COMPANY', 'Linked company not found or inactive.');
    }
    if (isRep && comp.ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot link task to another rep company.');
    }
  }

  if (links.leadId) {
    const lead = await prisma.lead.findUnique({
      where: { id: links.leadId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!lead || !lead.isActive) {
      throw new AppError(400, 'INVALID_LEAD', 'Linked lead not found or inactive.');
    }
    if (isRep && lead.ownerId !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot link task to another rep lead.');
    }
  }

  if (links.opportunityId) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: links.opportunityId },
      select: { id: true, ownerId: true, isActive: true },
    });
    if (!opp || !opp.isActive) {
      throw new AppError(
        400,
        'INVALID_OPPORTUNITY',
        'Linked opportunity not found or inactive.'
      );
    }
    if (isRep && opp.ownerId !== user.id) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Cannot link task to another rep opportunity.'
      );
    }
  }
}

export async function listTasks(query: ListTasksQuery, user: AuthenticatedUser) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;

  if (isRep && (query.view === 'team' || (query.assignedToId && query.assignedToId !== user.id))) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only view their own assigned tasks.'
    );
  }

  const effectiveIsActive = isRep ? 'true' : query.isActive;
  const effectiveAssignedToId = isRep
    ? user.id
    : query.view === 'my'
      ? user.id
      : query.assignedToId;

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const overdueOnly = query.view === 'overdue' || query.overdue === 'true';

  const where: Prisma.TaskWhereInput = {
    ...(effectiveAssignedToId ? { assignedToId: effectiveAssignedToId } : {}),
    ...(effectiveIsActive !== 'all'
      ? { isActive: effectiveIsActive === 'true' }
      : {}),
    ...(query.companyId ? { companyId: query.companyId } : {}),
    ...(query.leadId ? { leadId: query.leadId } : {}),
    ...(query.opportunityId ? { opportunityId: query.opportunityId } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(overdueOnly
      ? {
          status: { in: OPEN_TASK_STATUSES },
          dueDate: { lt: now },
        }
      : query.overdue === 'false'
        ? {
            NOT: {
              AND: [
                { status: { in: OPEN_TASK_STATUSES } },
                { dueDate: { lt: now } },
              ],
            },
          }
        : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { company: { name: { contains: query.search, mode: 'insensitive' } } },
            { lead: { companyName: { contains: query.search, mode: 'insensitive' } } },
            { opportunity: { title: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const scopeFilter: Prisma.TaskWhereInput = {
    isActive: true,
    ...(isRep ? { assignedToId: user.id } : {}),
  };

  const [rows, total, myOpenCount, overdueCount, dueTodayCount, completedCount, teamOpenCount] =
    await Promise.all([
      prisma.task.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        include: {
          assignedTo: { select: { id: true, name: true, email: true, role: true } },
          company: { select: { id: true, name: true } },
          lead: { select: { id: true, companyName: true, contactName: true } },
          opportunity: { select: { id: true, title: true, stage: true } },
        },
      }),
      prisma.task.count({ where }),
      prisma.task.count({
        where: {
          isActive: true,
          assignedToId: user.id,
          status: { in: OPEN_TASK_STATUSES },
        },
      }),
      prisma.task.count({
        where: {
          ...scopeFilter,
          ...(query.view === 'my' ? { assignedToId: user.id } : {}),
          status: { in: OPEN_TASK_STATUSES },
          dueDate: { lt: now },
        },
      }),
      prisma.task.count({
        where: {
          ...scopeFilter,
          ...(query.view === 'my' ? { assignedToId: user.id } : {}),
          status: { in: OPEN_TASK_STATUSES },
          dueDate: { gte: startOfToday, lte: endOfToday },
        },
      }),
      prisma.task.count({
        where: {
          ...scopeFilter,
          ...(query.view === 'my' ? { assignedToId: user.id } : {}),
          status: TaskStatus.COMPLETED,
        },
      }),
      prisma.task.count({
        where: {
          ...scopeFilter,
          status: { in: OPEN_TASK_STATUSES },
        },
      }),
    ]);

  return {
    items: rows.map(formatTaskDto),
    summary: {
      myOpenCount,
      overdueCount,
      dueTodayCount,
      completedCount,
      teamOpenCount,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getTaskById(id: string, user: AuthenticatedUser) {
  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      assignedTo: { select: { id: true, name: true, email: true, role: true } },
      company: { select: { id: true, name: true } },
      lead: { select: { id: true, companyName: true, contactName: true } },
      opportunity: { select: { id: true, title: true, stage: true } },
    },
  });

  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && task.assignedToId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot view tasks assigned to other users.');
  }

  return formatTaskDto(task);
}

export async function createTask(
  input: CreateTaskBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  let targetAssigneeId = user.id;
  if (input.assignedToId && input.assignedToId !== user.id) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives can only assign tasks to themselves.'
      );
    }
    const assignee = await prisma.user.findUnique({
      where: { id: input.assignedToId },
      select: { id: true, isActive: true },
    });
    if (!assignee || !assignee.isActive) {
      throw new AppError(400, 'INVALID_ASSIGNEE', 'Assignee must be an active user.');
    }
    targetAssigneeId = input.assignedToId;
  }

  await assertLinkedEntityAccess(
    {
      companyId: input.companyId,
      leadId: input.leadId,
      opportunityId: input.opportunityId,
    },
    user
  );

  const status = input.status ?? TaskStatus.TODO;
  const completedAt =
    status === TaskStatus.COMPLETED
      ? input.completedAt && typeof input.completedAt === 'string'
        ? new Date(input.completedAt)
        : new Date()
      : null;

  return prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        title: input.title,
        description: input.description ?? null,
        priority: input.priority,
        status,
        dueDate: new Date(input.dueDate),
        completedAt,
        assignedToId: targetAssigneeId,
        companyId: input.companyId ?? null,
        leadId: input.leadId ?? null,
        opportunityId: input.opportunityId ?? null,
        isActive: true,
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        company: { select: { id: true, name: true } },
        lead: { select: { id: true, companyName: true, contactName: true } },
        opportunity: { select: { id: true, title: true, stage: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: status === TaskStatus.COMPLETED ? 'TASK_COMPLETED' : 'TASK_CREATED',
        entityType: 'TASK',
        entityId: created.id,
        newState: {
          title: created.title,
          priority: created.priority,
          status: created.status,
          dueDate: created.dueDate,
          completedAt: created.completedAt,
          assignedToId: created.assignedToId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatTaskDto(created);
  });
}

export async function updateTask(
  id: string,
  input: UpdateTaskBody,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found.');
  }

  if (user.role === Role.SALES_REPRESENTATIVE && existing.assignedToId !== user.id) {
    throw new AppError(403, 'FORBIDDEN', 'Cannot modify tasks assigned to other users.');
  }

  if (!existing.isActive) {
    throw new AppError(400, 'TASK_INACTIVE', 'Cannot modify a deactivated task.');
  }

  if (input.assignedToId && input.assignedToId !== existing.assignedToId) {
    if (user.role === Role.SALES_REPRESENTATIVE) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only Sales Managers and Administrators can reassign tasks.'
      );
    }
    const newAssignee = await prisma.user.findUnique({
      where: { id: input.assignedToId },
      select: { id: true, isActive: true },
    });
    if (!newAssignee || !newAssignee.isActive) {
      throw new AppError(400, 'INVALID_ASSIGNEE', 'Target assignee must be an active user.');
    }
  }

  await assertLinkedEntityAccess(
    {
      companyId: input.companyId,
      leadId: input.leadId,
      opportunityId: input.opportunityId,
    },
    user
  );

  const nextStatus = input.status ?? existing.status;

  // Enforce COMPLETED -> non-null completedAt timestamp
  let nextCompletedAt: Date | null = existing.completedAt;
  if (nextStatus === TaskStatus.COMPLETED) {
    if (input.completedAt === null) {
      throw new AppError(
        400,
        'COMPLETED_AT_REQUIRED',
        'COMPLETED tasks require a completedAt timestamp.'
      );
    }
    nextCompletedAt =
      input.completedAt && typeof input.completedAt === 'string'
        ? new Date(input.completedAt)
        : existing.completedAt ?? new Date();
  } else if (input.status !== undefined) {
    nextCompletedAt = null;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        status: nextStatus,
        ...(input.dueDate !== undefined ? { dueDate: new Date(input.dueDate) } : {}),
        completedAt: nextCompletedAt,
        ...(input.assignedToId !== undefined
          ? { assignedToId: input.assignedToId }
          : {}),
        ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
        ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
        ...(input.opportunityId !== undefined
          ? { opportunityId: input.opportunityId }
          : {}),
      },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        company: { select: { id: true, name: true } },
        lead: { select: { id: true, companyName: true, contactName: true } },
        opportunity: { select: { id: true, title: true, stage: true } },
      },
    });

    const completedTransition =
      existing.status !== TaskStatus.COMPLETED &&
      updated.status === TaskStatus.COMPLETED;

    await recordAuditLog(
      {
        actorId: user.id,
        action: completedTransition ? 'TASK_COMPLETED' : 'TASK_UPDATED',
        entityType: 'TASK',
        entityId: id,
        previousState: {
          status: existing.status,
          completedAt: existing.completedAt,
          assignedToId: existing.assignedToId,
        },
        newState: {
          status: updated.status,
          completedAt: updated.completedAt,
          assignedToId: updated.assignedToId,
        },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatTaskDto(updated);
  });
}

export async function deactivateTask(
  id: string,
  user: AuthenticatedUser,
  ipAddress?: string | null
) {
  const existing = await prisma.task.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found.');
  }

  if (!existing.isActive) {
    return formatTaskDto(existing);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id },
      data: { isActive: false },
    });

    await recordAuditLog(
      {
        actorId: user.id,
        action: 'TASK_DEACTIVATED',
        entityType: 'TASK',
        entityId: id,
        previousState: { title: existing.title, isActive: true },
        newState: { title: existing.title, isActive: false },
        ipAddress: ipAddress ?? null,
      },
      tx
    );

    return formatTaskDto(updated);
  });
}
