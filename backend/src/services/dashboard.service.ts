import { LeadStatus, OpportunityStage, Prisma, Role, TaskStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AuthenticatedUser } from '../types/express';
import { AppError } from '../utils/AppError';
import { DashboardMetricsQuery } from '../validators/analytics.validator';
import { KANBAN_STAGES } from '../validators/opportunity.validator';
import { computeWeightedValue } from './opportunity.service';

const OPEN_TASK_STATUSES: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
];

const OPEN_OPP_STAGES: OpportunityStage[] = [
  OpportunityStage.QUALIFICATION,
  OpportunityStage.NEEDS_ANALYSIS,
  OpportunityStage.PROPOSAL,
  OpportunityStage.NEGOTIATION,
  OpportunityStage.PROSPECTING,
  OpportunityStage.PROPOSAL_SENT,
];

function buildDateRange(startDate?: string, endDate?: string): { gte?: Date; lte?: Date } | undefined {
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

function normalizeStage(stage: OpportunityStage): OpportunityStage {
  if (stage === OpportunityStage.PROSPECTING) return OpportunityStage.QUALIFICATION;
  if (stage === OpportunityStage.PROPOSAL_SENT) return OpportunityStage.PROPOSAL;
  return stage;
}

export async function getDashboardMetrics(
  query: DashboardMetricsQuery,
  user: AuthenticatedUser
) {
  const isRep = user.role === Role.SALES_REPRESENTATIVE;
  if (isRep && query.ownerId && query.ownerId !== user.id) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales representatives cannot query dashboard metrics for another employee.'
    );
  }
  const scopedOwnerId = isRep ? user.id : query.ownerId;
  const dateRange = buildDateRange(query.startDate, query.endDate);
  const now = new Date();

  const companyWhere: Prisma.CompanyWhereInput = {
    isActive: true,
    ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const contactWhere: Prisma.ContactWhereInput = {
    isActive: true,
    company: {
      isActive: true,
      ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    },
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const leadBaseWhere: Prisma.LeadWhereInput = {
    isActive: true,
    ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const openOppWhere: Prisma.OpportunityWhereInput = {
    isActive: true,
    stage: { in: OPEN_OPP_STAGES },
    ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const wonOppWhere: Prisma.OpportunityWhereInput = {
    isActive: true,
    stage: OpportunityStage.WON,
    ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    ...(dateRange ? { wonLostDate: dateRange } : {}),
  };

  const allOppWhere: Prisma.OpportunityWhereInput = {
    isActive: true,
    ...(scopedOwnerId ? { ownerId: scopedOwnerId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const overdueTaskWhere: Prisma.TaskWhereInput = {
    isActive: true,
    status: { in: OPEN_TASK_STATUSES },
    dueDate: { lt: now },
    ...(scopedOwnerId ? { assignedToId: scopedOwnerId } : {}),
    ...(dateRange ? { dueDate: { ...dateRange, lt: now } } : {}),
  };

  const [
    totalActiveCompanies,
    totalActiveContacts,
    newLeads,
    qualifiedLeads,
    convertedLeads,
    totalLeads,
    openOpportunities,
    openOppSums,
    wonOppSums,
    overdueTasks,
    leadsBySourceRows,
    oppsForCharts,
    wonOppsForMonthly,
    tasksForEmployeeChart,
  ] = await Promise.all([
    prisma.company.count({ where: companyWhere }),
    prisma.contact.count({ where: contactWhere }),
    prisma.lead.count({ where: { ...leadBaseWhere, status: LeadStatus.NEW } }),
    prisma.lead.count({ where: { ...leadBaseWhere, status: LeadStatus.QUALIFIED } }),
    prisma.lead.count({ where: { ...leadBaseWhere, status: LeadStatus.CONVERTED } }),
    prisma.lead.count({ where: leadBaseWhere }),
    prisma.opportunity.count({ where: openOppWhere }),
    prisma.opportunity.aggregate({
      where: openOppWhere,
      _sum: { dealValue: true, estimatedValue: true },
    }),
    prisma.opportunity.aggregate({
      where: wonOppWhere,
      _sum: { dealValue: true, estimatedValue: true },
    }),
    prisma.task.count({ where: overdueTaskWhere }),
    prisma.lead.groupBy({
      by: ['source'],
      where: leadBaseWhere,
      _count: { id: true },
      _sum: { estimatedValue: true },
      orderBy: { _count: { id: 'desc' } },
    }),
    prisma.opportunity.findMany({
      where: allOppWhere,
      select: {
        stage: true,
        dealValue: true,
        estimatedValue: true,
        probability: true,
      },
    }),
    prisma.opportunity.findMany({
      where: {
        ...wonOppWhere,
        wonLostDate: dateRange ?? { not: null },
      },
      select: {
        wonLostDate: true,
        dealValue: true,
        estimatedValue: true,
      },
      orderBy: { wonLostDate: 'asc' },
    }),
    prisma.task.findMany({
      where: {
        isActive: true,
        ...(scopedOwnerId ? { assignedToId: scopedOwnerId } : {}),
        ...(dateRange ? { dueDate: dateRange } : {}),
      },
      select: {
        status: true,
        dueDate: true,
        assignedToId: true,
        assignedTo: { select: { id: true, name: true } },
      },
    }),
  ]);

  // Fallback safely if any open deal lacks dealValue (use estimatedValue)
  const openPipelineValueLkr = Number(
    (
      Number(openOppSums._sum.dealValue ?? 0) ||
      Number(openOppSums._sum.estimatedValue ?? 0)
    ).toFixed(2)
  );
  const wonRevenueLkr = Number(
    (
      Number(wonOppSums._sum.dealValue ?? 0) ||
      Number(wonOppSums._sum.estimatedValue ?? 0)
    ).toFixed(2)
  );
  const leadConversionRate =
    totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

  // Chart 1: Leads by Source
  const leadsBySource = leadsBySourceRows.map((row) => ({
    source: row.source,
    count: row._count.id,
    estimatedLkr: Number(row._sum.estimatedValue ?? 0),
  }));

  // Chart 2 & Chart 5: Opportunities by Stage & Weighted vs Total Pipeline
  const stageMap = new Map<
    OpportunityStage,
    { stage: OpportunityStage; count: number; totalLkr: number; weightedLkr: number }
  >();
  for (const st of KANBAN_STAGES) {
    stageMap.set(st, { stage: st, count: 0, totalLkr: 0, weightedLkr: 0 });
  }

  for (const opp of oppsForCharts) {
    const val = Number(opp.dealValue ?? opp.estimatedValue);
    const weighted = computeWeightedValue(val, opp.probability);
    const bucket = stageMap.get(normalizeStage(opp.stage));
    if (bucket) {
      bucket.count += 1;
      bucket.totalLkr = Number((bucket.totalLkr + val).toFixed(2));
      bucket.weightedLkr = Number((bucket.weightedLkr + weighted).toFixed(2));
    }
  }

  const opportunitiesByStage = Array.from(stageMap.values());
  const weightedVsTotalPipeline = opportunitiesByStage.filter(
    (s) => s.stage !== OpportunityStage.WON && s.stage !== OpportunityStage.LOST
  );

  // Exact open pipeline LKR from active open stages
  const exactOpenPipelineLkr = Number(
    weightedVsTotalPipeline.reduce((acc, s) => acc + s.totalLkr, 0).toFixed(2)
  );

  // Chart 3: Monthly Won Revenue
  const monthBuckets = new Map<
    string,
    { month: string; wonRevenueLkr: number; wonCount: number }
  >();
  for (const won of wonOppsForMonthly) {
    if (!won.wonLostDate) continue;
    const monthKey = won.wonLostDate.toISOString().slice(0, 7);
    const amount = Number(won.dealValue ?? won.estimatedValue);
    const existing = monthBuckets.get(monthKey) ?? {
      month: monthKey,
      wonRevenueLkr: 0,
      wonCount: 0,
    };
    existing.wonRevenueLkr = Number((existing.wonRevenueLkr + amount).toFixed(2));
    existing.wonCount += 1;
    monthBuckets.set(monthKey, existing);
  }
  const monthlyWonRevenue = Array.from(monthBuckets.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // Chart 4: Task Completion by Employee
  const empMap = new Map<
    string,
    {
      employeeId: string;
      employeeName: string;
      completedCount: number;
      openCount: number;
      overdueCount: number;
      completionRate: number;
    }
  >();

  for (const t of tasksForEmployeeChart) {
    const entry = empMap.get(t.assignedToId) ?? {
      employeeId: t.assignedTo.id,
      employeeName: t.assignedTo.name,
      completedCount: 0,
      openCount: 0,
      overdueCount: 0,
      completionRate: 0,
    };
    if (t.status === TaskStatus.COMPLETED) {
      entry.completedCount += 1;
    } else if (OPEN_TASK_STATUSES.includes(t.status)) {
      if (t.dueDate.getTime() < now.getTime()) {
        entry.overdueCount += 1;
      } else {
        entry.openCount += 1;
      }
    }
    empMap.set(t.assignedToId, entry);
  }

  const taskCompletionByEmployee = Array.from(empMap.values()).map((e) => {
    const denom = e.completedCount + e.openCount + e.overdueCount;
    return {
      ...e,
      completionRate: denom > 0 ? Number(((e.completedCount / denom) * 100).toFixed(1)) : 0,
    };
  });

  return {
    scope: isRep ? 'PERSONAL' : query.ownerId ? 'FILTERED_EMPLOYEE' : 'TEAM',
    currency: 'LKR',
    kpis: {
      totalActiveCompanies,
      totalActiveContacts,
      newLeads,
      qualifiedLeads,
      openOpportunities,
      openPipelineValueLkr: exactOpenPipelineLkr || openPipelineValueLkr,
      wonRevenueLkr,
      leadConversionRate,
      overdueTasks,
    },
    charts: {
      leadsBySource,
      opportunitiesByStage,
      monthlyWonRevenue,
      taskCompletionByEmployee,
      weightedVsTotalPipeline,
    },
  };
}
