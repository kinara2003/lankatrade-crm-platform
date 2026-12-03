import { Role } from './auth';

export type OpportunityStage =
  | 'QUALIFICATION'
  | 'NEEDS_ANALYSIS'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';

export interface OpportunityItem {
  id: string;
  title: string;
  companyId: string;
  company: {
    id: string;
    name: string;
    city: string | null;
  };
  contactId: string | null;
  contact: {
    id: string;
    fullName: string;
    phone: string;
  } | null;
  leadId: string | null;
  productId: string | null;
  product: {
    id: string;
    sku: string;
    name: string;
  } | null;
  ownerId: string;
  owner: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  stage: OpportunityStage;
  estimatedValue: number;
  dealValue: number;
  probability: number;
  weightedValue: number;
  currency: string;
  expectedCloseDate: string | null;
  wonLostDate: string | null;
  lostReason: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StageSummary {
  stage: OpportunityStage;
  count: number;
  totalLkr: number;
  weightedLkr: number;
}

export interface OpportunityTotals {
  openPipelineLkr: number;
  weightedPipelineLkr: number;
  wonRevenueLkr: number;
  totalCount: number;
}
