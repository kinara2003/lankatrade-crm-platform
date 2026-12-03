import { Role } from './auth';

export interface OwnerSummary {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface ContactItem {
  id: string;
  companyId: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  phone: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyListItem {
  id: string;
  name: string;
  industry: string;
  registrationNo: string | null;
  phone: string;
  address: string | null;
  city: string | null;
  ownerId: string;
  owner: OwnerSummary;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  contactsCount: number;
  primaryContact: {
    id: string;
    fullName: string;
    jobTitle: string | null;
    email: string | null;
    phone: string;
    isPrimary: boolean;
  } | null;
  activeOpportunitiesCount: number;
  wonRevenueLkr: number;
}

export interface CompanyHistoryEvent {
  id: string;
  kind: 'ACTIVITY' | 'OPPORTUNITY' | 'TASK' | 'LEAD' | 'CONTACT';
  title: string;
  subtitle: string;
  timestamp: string;
  badge: string;
  actorName?: string | null;
  amountLkr?: number | null;
}

export interface CompanyDetail {
  id: string;
  name: string;
  industry: string;
  registrationNo: string | null;
  phone: string;
  address: string | null;
  city: string | null;
  ownerId: string;
  owner: OwnerSummary;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  contacts: ContactItem[];
  opportunities: Array<{
    id: string;
    title: string;
    stage: string;
    estimatedValue: string;
    dealValue: string | null;
    currency: string;
    expectedCloseDate: string | null;
    wonLostDate: string | null;
    lostReason: string | null;
    isActive: boolean;
    owner: { id: string; name: string };
    product: { id: string; sku: string; name: string } | null;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    dueDate: string;
    completedAt: string | null;
    assignedTo: { id: string; name: string };
  }>;
  metrics: {
    openPipelineLkr: number;
    wonRevenueLkr: number;
    activeContactsCount: number;
    openTasksCount: number;
  };
  history: CompanyHistoryEvent[];
}
