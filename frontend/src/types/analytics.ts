import { Role } from './auth';

export interface DashboardMetricsResponse {
  scope: 'PERSONAL' | 'TEAM' | 'FILTERED_EMPLOYEE';
  currency: 'LKR';
  kpis: {
    totalActiveCompanies: number;
    totalActiveContacts: number;
    newLeads: number;
    qualifiedLeads: number;
    openOpportunities: number;
    openPipelineValueLkr: number;
    wonRevenueLkr: number;
    leadConversionRate: number;
    overdueTasks: number;
  };
  charts: {
    leadsBySource: Array<{
      source: string;
      count: number;
      estimatedLkr: number;
    }>;
    opportunitiesByStage: Array<{
      stage: string;
      count: number;
      totalLkr: number;
      weightedLkr: number;
    }>;
    monthlyWonRevenue: Array<{
      month: string;
      wonRevenueLkr: number;
      wonCount: number;
    }>;
    taskCompletionByEmployee: Array<{
      employeeId: string;
      employeeName: string;
      completedCount: number;
      openCount: number;
      overdueCount: number;
      completionRate: number;
    }>;
    weightedVsTotalPipeline: Array<{
      stage: string;
      totalLkr: number;
      weightedLkr: number;
    }>;
  };
}

export interface LeadReportRow {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  source: string;
  status: string;
  estimatedValueLkr: number;
  ownerName: string;
  convertedAt: string;
  createdAt: string;
}

export interface OpportunityReportRow {
  id: string;
  title: string;
  companyName: string;
  stage: string;
  dealValueLkr: number;
  probability: number;
  weightedValueLkr: number;
  expectedCloseDate: string;
  wonLostDate: string;
  lostReason: string;
  ownerName: string;
}

export interface EmployeeActivityReportRow {
  employeeId: string;
  employeeName: string;
  role: Role;
  activeCompanies: number;
  totalLeads: number;
  convertedLeads: number;
  openPipelineLkr: number;
  wonRevenueLkr: number;
  completedTasks: number;
  overdueTasks: number;
  activitiesLogged: number;
}

export interface OverdueTaskReportRow {
  id: string;
  title: string;
  priority: string;
  status: string;
  dueDate: string;
  daysOverdue: number;
  assigneeName: string;
  linkedRecord: string;
}

export interface AuditLogItem {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  previousState: unknown;
  newState: unknown;
  ipAddress: string | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
}
