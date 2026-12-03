import { Role } from './auth';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'TODO' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type LoggableActivityType = 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE' | 'FOLLOW_UP';

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  completedAt: string | null;
  isOverdue: boolean;
  assignedToId: string;
  assignedTo: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  companyId: string | null;
  company: { id: string; name: string } | null;
  leadId: string | null;
  lead: { id: string; companyName: string; contactName: string } | null;
  opportunityId: string | null;
  opportunity: { id: string; title: string; stage: string } | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskSummary {
  myOpenCount: number;
  overdueCount: number;
  dueTodayCount: number;
  completedCount: number;
  teamOpenCount: number;
}

export interface ActivityFeedItem {
  id: string;
  type: string;
  subject: string;
  summary: string | null;
  occurredAt: string;
  user: { id: string; name: string; role: Role };
  company: { id: string; name: string } | null;
  contact: { id: string; fullName: string } | null;
  lead: { id: string; companyName: string } | null;
  opportunity: { id: string; title: string } | null;
}
