import { Role } from './auth';

export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'UNQUALIFIED'
  | 'CONVERTED';

export interface LeadItem {
  id: string;
  companyName: string;
  contactName: string;
  email: string | null;
  phone: string;
  source: string;
  estimatedValue: number;
  currency: string;
  status: LeadStatus;
  ownerId: string;
  owner: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  productId: string | null;
  product: {
    id: string;
    sku: string;
    name: string;
    unitPrice: number;
    currency: string;
  } | null;
  convertedCompanyId: string | null;
  convertedCompany: {
    id: string;
    name: string;
  } | null;
  opportunity: {
    id: string;
    title: string;
    stage: string;
  } | null;
  convertedAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDetail extends LeadItem {
  convertedContact: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string;
  } | null;
  activities: Array<{
    id: string;
    type: string;
    subject: string;
    summary: string | null;
    occurredAt: string;
    user: { id: string; name: string; role: Role };
  }>;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string;
    completedAt: string | null;
    assignedTo: { id: string; name: string };
  }>;
}
