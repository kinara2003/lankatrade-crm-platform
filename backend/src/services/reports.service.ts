import { OpportunityStage, Prisma, Role, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { buildCsv } from '../utils/csv';
import {
  AuditLogQuery,
  EmployeeActivityReportQuery,
  LeadReportQuery,
  OpportunityReportQuery,
  OverdueTaskReportQuery,
} from '../validators/analytics.validator';
import { computeWeightedValue } from './opportunity.service';

const OPEN_TASK_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
];

function buildDateRange(startDate?: string, endDate?: string) {
  if (!startDate && !endDate) return undefined;
  const range: { gte?: Date; lte?: Date } = {};
  if (startDate) {
    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    range.gte = start;
  }
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return range;
}

export async function getLeadReport(
  query: LeadReportQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  if (isRep && query.ownerId && query.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales representatives cannot query lead reports for another employee.'
    );
  }
  const dateRange = buildDateRange(query.startDate, query.endDate);

  const leads = await prisma.lead.findMany({
    where: {
      isActive: true,
      ...(isRep ? { ownerId: user.id } : query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.source ? { source: query.source } : {}),
      ...(dateRange ? { createdAt: dateRange } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      owner: { select: { id: true, name: true } },
    },
  });

  const rows = leads.map((l) => ({
    id: l.id,
    companyName: l.companyName,
    contactName: l.contactName,
    phone: l.phone,
    email: l.email ?? '',
    source: l.source,
    status: l.status,
    estimatedValueLkr: Number(l.estimatedValue),
    currency: l.currency,
    ownerName: l.owner.name,
    convertedAt: l.convertedAt ? l.convertedAt.toISOString().slice(0, 10) : '',
    createdAt: l.createdAt.toISOString().slice(0, 10),
  }));

  if (query.format === 'csv') {
    return buildCsv(rows, [
      { header: 'Lead ID', accessor: (r) => r.id },
      { header: 'Company Name', accessor: (r) => r.companyName },
      { header: 'Contact Name', accessor: (r) => r.contactName },
      { header: 'Phone', accessor: (r) => r.phone },
      { header: 'Email', accessor: (r) => r.email },
      { header: 'Source', accessor: (r) => r.source },
      { header: 'Status', accessor: (r) => r.status },
      { header: 'Estimated Value (LKR)', accessor: (r) => r.estimatedValueLkr.toFixed(2) },
      { header: 'Owner', accessor: (r) => r.ownerName },
      { header: 'Converted Date', accessor: (r) => r.convertedAt },
      { header: 'Created Date', accessor: (r) => r.createdAt },
    ]);
  }

  return rows;
}

export async function getOpportunityReport(
  query: OpportunityReportQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  if (isRep && query.ownerId && query.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales representatives cannot query opportunity reports for another employee.'
    );
  }
  const dateRange = buildDateRange(query.startDate, query.endDate);

  const opps = await prisma.opportunity.findMany({
    where: {
      isActive: true,
      ...(isRep ? { ownerId: user.id } : query.ownerId ? { ownerId: query.ownerId } : {}),
      ...(query.stage ? { stage: query.stage } : {}),
      ...(dateRange ? { createdAt: dateRange } : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      company: { select: { name: true } },
      owner: { select: { name: true } },
    },
  });

  const rows = opps.map((o) => {
    const dealValueLkr = Number(o.dealValue ?? o.estimatedValue);
    return {
      id: o.id,
      title: o.title,
      companyName: o.company.name,
      stage: o.stage,
      dealValueLkr,
      probability: o.probability,
      weightedValueLkr: computeWeightedValue(dealValueLkr, o.probability),
      currency: o.currency,
      expectedCloseDate: o.expectedCloseDate
        ? o.expectedCloseDate.toISOString().slice(0, 10)
        : '',
      wonLostDate: o.wonLostDate ? o.wonLostDate.toISOString().slice(0, 10) : '',
      lostReason: o.lostReason ?? '',
      ownerName: o.owner.name,
    };
  });

  if (query.format === 'csv') {
    return buildCsv(rows, [
      { header: 'Opportunity ID', accessor: (r) => r.id },
      { header: 'Title', accessor: (r) => r.title },
      { header: 'Company', accessor: (r) => r.companyName },
      { header: 'Stage', accessor: (r) => r.stage },
      { header: 'Deal Value (LKR)', accessor: (r) => r.dealValueLkr.toFixed(2) },
      { header: 'Probability (%)', accessor: (r) => r.probability },
      { header: 'Weighted Value (LKR)', accessor: (r) => r.weightedValueLkr.toFixed(2) },
      { header: 'Expected Close Date', accessor: (r) => r.expectedCloseDate },
      { header: 'Won/Lost Date', accessor: (r) => r.wonLostDate },
      { header: 'Lost Reason', accessor: (r) => r.lostReason },
      { header: 'Owner', accessor: (r) => r.ownerName },
    ]);
  }

  return rows;
}

export async function getEmployeeActivityReport(
  query: EmployeeActivityReportQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  if (isRep && query.ownerId && query.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales representatives cannot query employee activity reports for another employee.'
    );
  }
  const dateRange = buildDateRange(query.startDate, query.endDate);
  const now = new Date();

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(isRep ? { id: user.id } : query.ownerId ? { id: query.ownerId } : {}),
    },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      companies: {
        where: { isActive: true, ...(dateRange ? { createdAt: dateRange } : {}) },
        select: { id: true },
      },
      leads: {
        where: { isActive: true, ...(dateRange ? { createdAt: dateRange } : {}) },
        select: { status: true },
      },
      opportunities: {
        where: { isActive: true, ...(dateRange ? { createdAt: dateRange } : {}) },
        select: { stage: true, dealValue: true, estimatedValue: true },
      },
      tasks: {
        where: { isActive: true, ...(dateRange ? { dueDate: dateRange } : {}) },
        select: { status: true, dueDate: true },
      },
      activities: {
        where: dateRange ? { occurredAt: dateRange } : undefined,
        select: { id: true },
      },
    },
  });

  const rows = users.map((u) => {
    const wonRevenueLkr = u.opportunities
      .filter((o) => o.stage === OpportunityStage.WON)
      .reduce((sum, o) => sum + Number(o.dealValue ?? o.estimatedValue), 0);

    const openPipelineLkr = u.opportunities
      .filter((o) => o.stage !== OpportunityStage.WON && o.stage !== OpportunityStage.LOST)
      .reduce((sum, o) => sum + Number(o.dealValue ?? o.estimatedValue), 0);

    const completedTasks = u.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const overdueTasks = u.tasks.filter(
      (t) => OPEN_TASK_STATUSES.includes(t.status) && t.dueDate.getTime() < now.getTime()
    ).length;

    return {
      employeeId: u.id,
      employeeName: u.name,
      role: u.role,
      activeCompanies: u.companies.length,
      totalLeads: u.leads.length,
      convertedLeads: u.leads.filter((l) => l.status === 'CONVERTED').length,
      openPipelineLkr: Number(openPipelineLkr.toFixed(2)),
      wonRevenueLkr: Number(wonRevenueLkr.toFixed(2)),
      completedTasks,
      overdueTasks,
      activitiesLogged: u.activities.length,
    };
  });

  if (query.format === 'csv') {
    return buildCsv(rows, [
      { header: 'Employee Name', accessor: (r) => r.employeeName },
      { header: 'Role', accessor: (r) => r.role },
      { header: 'Active Companies', accessor: (r) => r.activeCompanies },
      { header: 'Leads Handled', accessor: (r) => r.totalLeads },
      { header: 'Converted Leads', accessor: (r) => r.convertedLeads },
      { header: 'Open Pipeline (LKR)', accessor: (r) => r.openPipelineLkr.toFixed(2) },
      { header: 'Won Revenue (LKR)', accessor: (r) => r.wonRevenueLkr.toFixed(2) },
      { header: 'Completed Tasks', accessor: (r) => r.completedTasks },
      { header: 'Overdue Tasks', accessor: (r) => r.overdueTasks },
      { header: 'Activities Logged', accessor: (r) => r.activitiesLogged },
    ]);
  }

  return rows;
}

export async function getOverdueTaskReport(
  query: OverdueTaskReportQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  if (isRep && query.assignedToId && query.assignedToId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales representatives cannot query overdue task reports for another employee.'
    );
  }
  const now = new Date();
  const dateRange = buildDateRange(query.startDate, query.endDate);

  const tasks = await prisma.task.findMany({
    where: {
      isActive: true,
      status: { in: OPEN_TASK_STATUSES },
      dueDate: dateRange ? { ...dateRange, lt: now } : { lt: now },
      ...(isRep
        ? { assignedToId: user.id }
        : query.assignedToId
          ? { assignedToId: query.assignedToId }
          : {}),
      ...(query.priority ? { priority: query.priority } : {}),
    },
    orderBy: { dueDate: 'asc' },
    include: {
      assignedTo: { select: { name: true } },
      company: { select: { name: true } },
      lead: { select: { companyName: true } },
      opportunity: { select: { title: true } },
    },
  });

  const rows = tasks.map((t) => {
    const daysOverdue = Math.max(
      1,
      Math.ceil((now.getTime() - t.dueDate.getTime()) / (24 * 3600 * 1000))
    );
    const linkedRecord =
      t.opportunity?.title ?? t.company?.name ?? t.lead?.companyName ?? 'General';
    return {
      id: t.id,
      title: t.title,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate.toISOString().slice(0, 16).replace('T', ' '),
      daysOverdue,
      assigneeName: t.assignedTo.name,
      linkedRecord,
    };
  });

  if (query.format === 'csv') {
    return buildCsv(rows, [
      { header: 'Task ID', accessor: (r) => r.id },
      { header: 'Title', accessor: (r) => r.title },
      { header: 'Priority', accessor: (r) => r.priority },
      { header: 'Status', accessor: (r) => r.status },
      { header: 'Due Date', accessor: (r) => r.dueDate },
      { header: 'Days Overdue', accessor: (r) => r.daysOverdue },
      { header: 'Assignee', accessor: (r) => r.assigneeName },
      { header: 'Linked Record', accessor: (r) => r.linkedRecord },
    ]);
  }

  return rows;
}

export async function getAuditLogsReport(query: AuditLogQuery) {
  const dateRange = buildDateRange(query.startDate, query.endDate);
  const statusKeyword = query.status?.trim();

  const where: Prisma.AuditLogWhereInput = {
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
    ...(statusKeyword
      ? {
          OR: [
            { action: { contains: statusKeyword, mode: 'insensitive' } },
            { entityType: { contains: statusKeyword, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { action: { contains: query.search, mode: 'insensitive' } },
            { entityType: { contains: query.search, mode: 'insensitive' } },
            { actor: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  if (query.format === 'csv') {
    const allLogs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        actor: { select: { name: true, email: true, role: true } },
      },
    });

    return buildCsv(allLogs, [
      { header: 'Timestamp', accessor: (r) => r.createdAt.toISOString() },
      { header: 'Actor', accessor: (r) => r.actor?.name ?? 'System / Unknown' },
      { header: 'Role', accessor: (r) => r.actor?.role ?? '' },
      { header: 'Action', accessor: (r) => r.action },
      { header: 'Entity Type', accessor: (r) => r.entityType },
      { header: 'Entity ID', accessor: (r) => r.entityId ?? '' },
      {
        header: 'Previous State',
        accessor: (r) => (r.previousState ? JSON.stringify(r.previousState) : ''),
      },
      {
        header: 'New State',
        accessor: (r) => (r.newState ? JSON.stringify(r.newState) : ''),
      },
      { header: 'IP Address', accessor: (r) => r.ipAddress ?? '' },
    ]);
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total, actionRows, entityRows] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      distinct: ['action'],
      select: { action: true },
      orderBy: { action: 'asc' },
    }),
    prisma.auditLog.findMany({
      distinct: ['entityType'],
      select: { entityType: true },
      orderBy: { entityType: 'asc' },
    }),
  ]);

  return {
    items,
    actions: actionRows.map((a) => a.action),
    entityTypes: entityRows.map((e) => e.entityType),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
