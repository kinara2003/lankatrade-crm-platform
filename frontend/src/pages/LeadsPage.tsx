import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRightCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Mail,
  MessageSquarePlus,
  Phone,
  Plus,
  PowerOff,
  Search,
  Target,
  X,
} from 'lucide-react';
import { AiFollowUpAssistantPanel } from '../components/AiFollowUpAssistantPanel';
import { ConfirmDeactivateModal } from '../components/ConfirmDeactivateModal';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatDate, formatDateTime, formatLkr } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { CompanyListItem } from '../types/company';
import { LeadDetail, LeadItem, LeadStatus } from '../types/lead';

const STATUS_TABS: Array<{ key: LeadStatus | 'ALL'; label: string }> = [
  { key: 'ALL', label: 'All Leads' },
  { key: 'NEW', label: 'New' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'QUALIFIED', label: 'Qualified' },
  { key: 'UNQUALIFIED', label: 'Unqualified' },
  { key: 'CONVERTED', label: 'Converted' },
];

const STATUS_BADGE_MAP: Record<LeadStatus, string> = {
  NEW: 'bg-blue-50 text-blue-700 border-blue-200',
  CONTACTED: 'bg-amber-50 text-amber-700 border-amber-200',
  QUALIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UNQUALIFIED: 'bg-slate-100 text-slate-600 border-slate-300',
  CONVERTED: 'bg-blue-900 text-white border-blue-900',
};

const EDITABLE_STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED'];

interface LeadFormState {
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  source: string;
  estimatedValue: string;
  ownerId: string;
}

const EMPTY_LEAD_FORM: LeadFormState = {
  companyName: '',
  contactName: '',
  email: '',
  phone: '',
  source: 'Inbound Web',
  estimatedValue: '500000',
  ownerId: '',
};

export function LeadsPage() {
  const { user } = useAuth();
  const canGovern = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [statusTab, setStatusTab] = useState<LeadStatus | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | 'all'>('true');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<LeadStatus, number>>({
    NEW: 0,
    CONTACTED: 0,
    QUALIFIED: 0,
    UNQUALIFIED: 0,
    CONVERTED: 0,
  });
  const [sources, setSources] = useState<string[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [owners, setOwners] = useState<AuthUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<{
    message: string;
    companyId?: string;
  } | null>(null);

  // Create / Edit Lead modal
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [leadForm, setLeadForm] = useState<LeadFormState>(EMPTY_LEAD_FORM);
  const [leadFormError, setLeadFormError] = useState<string | null>(null);
  const [savingLead, setSavingLead] = useState(false);

  // Detail Slide-Over Drawer
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadDetail, setLeadDetail] = useState<LeadDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activityType, setActivityType] = useState<'CALL' | 'EMAIL' | 'MEETING' | 'NOTE'>('CALL');
  const [activitySubject, setActivitySubject] = useState('');
  const [activitySummary, setActivitySummary] = useState('');
  const [loggingActivity, setLoggingActivity] = useState(false);

  // Conversion Modal (QUALIFIED only)
  const [convertTarget, setConvertTarget] = useState<LeadItem | null>(null);
  const [companyMode, setCompanyMode] = useState<'new' | 'existing'>('new');
  const [existingCompanies, setExistingCompanies] = useState<CompanyListItem[]>([]);
  const [existingCompanyId, setExistingCompanyId] = useState('');
  const [convertIndustry, setConvertIndustry] = useState('Wholesale & Distribution');
  const [convertCity, setConvertCity] = useState('');
  const [opportunityTitle, setOpportunityTitle] = useState('');
  const [convertEstLkr, setConvertEstLkr] = useState('');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [convertError, setConvertError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  // Soft-delete modal
  const [deactivateTarget, setDeactivateTarget] = useState<LeadItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  useEffect(() => {
    if (!canGovern) return;
    apiRequest<AuthUser[]>('/users?isActive=true')
      .then((res) => setOwners(res.data))
      .catch(() => setOwners([]));
  }, [canGovern]);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        isActive: canGovern ? activeFilter : 'true',
      });
      if (statusTab !== 'ALL') params.set('status', statusTab);
      if (search.trim()) params.set('search', search.trim());
      if (sourceFilter) params.set('source', sourceFilter);
      if (canGovern && ownerFilter) params.set('ownerId', ownerFilter);

      const res = await apiRequest<{
        items: LeadItem[];
        statusCounts: Record<LeadStatus, number>;
        sources: string[];
      }>(`/leads?${params.toString()}`);

      setLeads(res.data.items);
      setStatusCounts(res.data.statusCounts);
      setSources(res.data.sources);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusTab, search, sourceFilter, ownerFilter, activeFilter, canGovern]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLeads();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchLeads]);

  const loadLeadDetail = useCallback(async (leadId: string) => {
    setSelectedLeadId(leadId);
    setDetailLoading(true);
    try {
      const res = await apiRequest<LeadDetail>(`/leads/${leadId}`);
      setLeadDetail(res.data);
    } catch {
      setLeadDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleQuickStatusChange = async (lead: LeadItem, nextStatus: LeadStatus) => {
    if (lead.status === 'CONVERTED' || nextStatus === 'CONVERTED') return;
    setError(null);
    try {
      await apiRequest(`/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await fetchLeads();
      if (selectedLeadId === lead.id) {
        await loadLeadDetail(lead.id);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update lead status.');
    }
  };

  const openCreateModal = () => {
    setEditingLead(null);
    setLeadForm({ ...EMPTY_LEAD_FORM, ownerId: user?.id ?? '' });
    setLeadFormError(null);
    setLeadModalOpen(true);
  };

  const openEditModal = (lead: LeadItem) => {
    setEditingLead(lead);
    setLeadForm({
      companyName: lead.companyName,
      contactName: lead.contactName,
      email: lead.email ?? '',
      phone: lead.phone,
      source: lead.source,
      estimatedValue: String(lead.estimatedValue),
      ownerId: lead.ownerId,
    });
    setLeadFormError(null);
    setLeadModalOpen(true);
  };

  const handleSaveLead = async (e: FormEvent) => {
    e.preventDefault();
    setLeadFormError(null);
    setSavingLead(true);

    try {
      const payload = {
        companyName: leadForm.companyName.trim(),
        contactName: leadForm.contactName.trim(),
        email: leadForm.email.trim() || null,
        phone: leadForm.phone.trim(),
        source: leadForm.source.trim(),
        estimatedValue: Number(leadForm.estimatedValue || 0),
        currency: 'LKR' as const,
        ...(canGovern && leadForm.ownerId ? { ownerId: leadForm.ownerId } : {}),
      };

      if (editingLead) {
        await apiRequest(`/leads/${editingLead.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/leads', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setLeadModalOpen(false);
      await fetchLeads();
      if (editingLead && selectedLeadId === editingLead.id) {
        await loadLeadDetail(editingLead.id);
      }
    } catch (err) {
      setLeadFormError(err instanceof ApiClientError ? err.message : 'Unable to save lead.');
    } finally {
      setSavingLead(false);
    }
  };

  const openConvertModal = async (lead: LeadItem) => {
    if (lead.status !== 'QUALIFIED') return;
    setConvertTarget(lead);
    setConvertError(null);
    setOpportunityTitle(`${lead.companyName} — Wholesale Opportunity`);
    setConvertEstLkr(String(lead.estimatedValue > 0 ? lead.estimatedValue : 500000));
    setConvertIndustry('Wholesale & Distribution');
    setConvertCity('');
    setExpectedCloseDate('');

    try {
      const compRes = await apiRequest<{ items: CompanyListItem[] }>(
        '/companies?limit=100&isActive=true'
      );
      setExistingCompanies(compRes.data.items);
      const exactMatch = compRes.data.items.find(
        (c) => c.name.toLowerCase() === lead.companyName.trim().toLowerCase()
      );
      if (exactMatch) {
        setCompanyMode('existing');
        setExistingCompanyId(exactMatch.id);
      } else {
        setCompanyMode('new');
        setExistingCompanyId(compRes.data.items[0]?.id ?? '');
      }
    } catch {
      setExistingCompanies([]);
      setCompanyMode('new');
    }
  };

  const handleConfirmConversion = async (e: FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    setConvertError(null);
    setConverting(true);

    try {
      const payload = {
        ...(companyMode === 'existing' && existingCompanyId
          ? { existingCompanyId }
          : {
              industry: convertIndustry.trim() || 'Wholesale & Distribution',
              city: convertCity.trim() || null,
            }),
        opportunityTitle: opportunityTitle.trim(),
        estimatedValue: Number(convertEstLkr),
        expectedCloseDate: expectedCloseDate || null,
      };

      const res = await apiRequest<{
        lead: { convertedCompanyId: string };
        opportunity: { id: string; title: string; stage: string };
      }>(`/leads/${convertTarget.id}/convert`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setBannerSuccess({
        message: `Converted "${convertTarget.companyName}" → Opportunity "${res.data.opportunity.title}" (${res.data.opportunity.stage}, LKR).`,
        companyId: res.data.lead.convertedCompanyId,
      });
      setConvertTarget(null);
      await fetchLeads();
      if (selectedLeadId === convertTarget.id) {
        await loadLeadDetail(convertTarget.id);
      }
    } catch (err) {
      setConvertError(
        err instanceof ApiClientError ? err.message : 'Lead conversion failed.'
      );
    } finally {
      setConverting(false);
    }
  };

  const handleLogActivity = async (e: FormEvent) => {
    e.preventDefault();
    if (!leadDetail || !activitySubject.trim()) return;
    setLoggingActivity(true);
    try {
      await apiRequest(`/leads/${leadDetail.id}/activities`, {
        method: 'POST',
        body: JSON.stringify({
          type: activityType,
          subject: activitySubject.trim(),
          summary: activitySummary.trim() || null,
        }),
      });
      setActivitySubject('');
      setActivitySummary('');
      await loadLeadDetail(leadDetail.id);
    } finally {
      setLoggingActivity(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await apiRequest(`/leads/${deactivateTarget.id}/deactivate`, {
        method: 'PATCH',
      });
      setDeactivateTarget(null);
      await fetchLeads();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to deactivate lead.'
      );
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  const totalAllStatuses = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {bannerSuccess && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
            <span>{bannerSuccess.message}</span>
          </div>
          <div className="flex items-center gap-3">
            {bannerSuccess.companyId && (
              <Link
                to={`/companies/${bannerSuccess.companyId}`}
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
              >
                <span>Open Company Account</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setBannerSuccess(null)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Status Tabs + Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Lead Intake & Qualification Pipeline
            </h2>
            <p className="text-xs text-slate-500">
              Only <strong>QUALIFIED</strong> leads can convert to Opportunities in LKR via atomic Prisma $transaction.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>New Lead</span>
          </button>
        </div>

        {/* Status Summary Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.key === 'ALL' ? totalAllStatuses : statusCounts[tab.key];
            const active = statusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusTab(tab.key);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                    active ? 'bg-blue-800 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search company, contact, phone..."
              className="w-full h-10 pl-9 pr-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
            >
              <option value="">All Sources</option>
              {sources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          {canGovern && (
            <>
              <div className="md:col-span-3">
                <select
                  value={ownerFilter}
                  onChange={(e) => {
                    setOwnerFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                >
                  <option value="">All Owners</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={activeFilter}
                  onChange={(e) => {
                    setActiveFilter(e.target.value as 'true' | 'false' | 'all');
                    setPage(1);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                >
                  <option value="true">Active Only</option>
                  <option value="false">Inactive Only</option>
                  <option value="all">All Records</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-rose-700 hover:text-rose-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Leads Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <Target className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No leads match your filters
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Capture a new B2B wholesale inquiry in LKR or adjust your status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Lead & Contact</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4 text-right">Est. Value (LKR)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Quick Update</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {leads.map((lead) => {
                  const isQualified = lead.status === 'QUALIFIED' && lead.isActive;
                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => void loadLeadDetail(lead.id)}
                          className="text-left font-semibold text-slate-900 hover:text-blue-900"
                        >
                          {lead.companyName}
                        </button>
                        <p className="text-xs text-slate-500">
                          {lead.contactName} • {lead.phone}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{lead.source}</td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-900">
                        {formatLkr(lead.estimatedValue)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE_MAP[lead.status]}`}
                        >
                          {lead.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {lead.status === 'CONVERTED' || !lead.isActive ? (
                          <span className="text-xs text-slate-400">Locked</span>
                        ) : (
                          <select
                            aria-label={`Change status for ${lead.companyName}`}
                            value={lead.status}
                            onChange={(e) =>
                              void handleQuickStatusChange(lead, e.target.value as LeadStatus)
                            }
                            className="h-8 px-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                          >
                            {EDITABLE_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{lead.owner.name}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!isQualified}
                            onClick={() => void openConvertModal(lead)}
                            title={
                              isQualified
                                ? 'Convert QUALIFIED lead to Opportunity'
                                : 'Only QUALIFIED leads can be converted'
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              isQualified
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5" />
                            <span>Convert</span>
                          </button>

                          {lead.status !== 'CONVERTED' && lead.isActive && (
                            <button
                              type="button"
                              onClick={() => openEditModal(lead)}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-900"
                              title="Edit Lead"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}

                          {canGovern && lead.isActive && (
                            <button
                              type="button"
                              onClick={() => setDeactivateTarget(lead)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Deactivate Lead"
                            >
                              <PowerOff className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>
              Page <strong className="text-slate-900">{meta.page}</strong> of{' '}
              <strong className="text-slate-900">{meta.totalPages}</strong> ({meta.total}{' '}
              leads)
            </span>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 px-2 rounded border border-slate-300 bg-white"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 font-medium"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 font-medium"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Lead Detail Slide-Over Drawer */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-2xl border-l border-slate-200 p-6 flex flex-col gap-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
                  Lead Detail & Activity Log
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  {leadDetail?.companyName || 'Loading...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedLeadId(null);
                  setLeadDetail(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !leadDetail ? (
              <div className="space-y-3">
                <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
              </div>
            ) : (
              <>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      {leadDetail.contactName}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_BADGE_MAP[leadDetail.status]}`}
                    >
                      {leadDetail.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      {leadDetail.phone}
                    </span>
                    {leadDetail.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3.5 w-3.5" />
                        {leadDetail.email}
                      </span>
                    )}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 text-xs">
                    <span>
                      Estimated Value:{' '}
                      <strong className="tabular-nums text-slate-900">
                        {formatLkr(leadDetail.estimatedValue)}
                      </strong>
                    </span>
                    <span>
                      Owner: <strong className="text-slate-900">{leadDetail.owner.name}</strong>
                    </span>
                  </div>

                  {leadDetail.status === 'QUALIFIED' && leadDetail.isActive && (
                    <button
                      type="button"
                      onClick={() => void openConvertModal(leadDetail)}
                      className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <ArrowRightCircle className="h-4 w-4" />
                      <span>Convert to Opportunity ($transaction)</span>
                    </button>
                  )}

                  {leadDetail.convertedCompany && (
                    <div className="mt-2 p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1">
                      <p className="font-semibold">
                        Converted on {formatDate(leadDetail.convertedAt)}
                      </p>
                      <p>
                        Opportunity: <strong>{leadDetail.opportunity?.title}</strong> (
                        {leadDetail.opportunity?.stage})
                      </p>
                      <Link
                        to={`/companies/${leadDetail.convertedCompany.id}`}
                        className="inline-flex items-center gap-1 font-semibold underline"
                      >
                        <span>View {leadDetail.convertedCompany.name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  )}
                </div>

                {/* AI Follow-Up Assistant Panel */}
                <AiFollowUpAssistantPanel
                  key={leadDetail.id}
                  targetType="LEAD"
                  targetId={leadDetail.id}
                  onApproved={() => void loadLeadDetail(leadDetail.id)}
                />

                {/* Log Activity Form */}
                <form
                  onSubmit={handleLogActivity}
                  className="p-4 rounded-xl border border-slate-200 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <MessageSquarePlus className="h-4 w-4 text-blue-900" />
                    <span>Log Follow-Up Activity</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={activityType}
                      onChange={(e) =>
                        setActivityType(
                          e.target.value as 'CALL' | 'EMAIL' | 'MEETING' | 'NOTE'
                        )
                      }
                      className="h-9 px-2 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="CALL">CALL</option>
                      <option value="EMAIL">EMAIL</option>
                      <option value="MEETING">MEETING</option>
                      <option value="NOTE">NOTE</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={activitySubject}
                      onChange={(e) => setActivitySubject(e.target.value)}
                      placeholder="Activity subject *"
                      className="col-span-2 h-9 px-3 text-xs rounded-lg border border-slate-300"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={activitySummary}
                    onChange={(e) => setActivitySummary(e.target.value)}
                    placeholder="Summary / qualification notes..."
                    className="w-full p-2.5 text-xs rounded-lg border border-slate-300"
                  />
                  <button
                    type="submit"
                    disabled={loggingActivity}
                    className="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold"
                  >
                    {loggingActivity ? 'Logging...' : 'Save Activity'}
                  </button>
                </form>

                {/* Lead Activity Timeline */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-3">
                    Activity History ({leadDetail.activities.length})
                  </h4>
                  {leadDetail.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">No activities logged yet.</p>
                  ) : (
                    <ol className="space-y-3 border-l border-slate-200 pl-4">
                      {leadDetail.activities.map((act) => (
                        <li key={act.id} className="relative text-xs">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            <Clock className="h-2.5 w-2.5" />
                            {act.type}
                          </span>
                          <span className="ml-2 text-slate-400">
                            {formatDateTime(act.occurredAt)}
                          </span>
                          <p className="mt-1 font-semibold text-slate-900">{act.subject}</p>
                          {act.summary && <p className="text-slate-600">{act.summary}</p>}
                          <p className="text-[11px] text-slate-400">By {act.user.name}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Lead Modal */}
      {leadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingLead ? 'Edit Lead' : 'New B2B Lead'}
              </h3>
              <button
                type="button"
                onClick={() => setLeadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {leadFormError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {leadFormError}
              </div>
            )}

            <form onSubmit={handleSaveLead} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={leadForm.companyName}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, companyName: e.target.value })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Contact Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={leadForm.contactName}
                    onChange={(e) =>
                      setLeadForm({ ...leadForm, contactName: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={leadForm.phone}
                    onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={leadForm.email}
                    onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Source *
                  </label>
                  <select
                    value={leadForm.source}
                    onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="Inbound Web">Inbound Web</option>
                    <option value="Trade Expo">Trade Expo</option>
                    <option value="Referral">Referral</option>
                    <option value="Cold Call">Cold Call</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Estimated Value (LKR) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={leadForm.estimatedValue}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, estimatedValue: e.target.value })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 tabular-nums"
                />
              </div>

              {canGovern && owners.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Assigned Owner (Manager / Admin)
                  </label>
                  <select
                    value={leadForm.ownerId}
                    onChange={(e) => setLeadForm({ ...leadForm, ownerId: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {owners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name} ({owner.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLeadModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLead}
                  className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingLead ? 'Saving...' : editingLead ? 'Save Changes' : 'Create Lead'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert QUALIFIED Lead to Opportunity Modal */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Atomic Prisma $transaction
                </span>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">
                  Convert Qualified Lead to Opportunity
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                disabled={converting}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {convertError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {convertError}
              </div>
            )}

            <form onSubmit={handleConfirmConversion} className="mt-4 space-y-4">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                Converting <strong>{convertTarget.companyName}</strong> will atomically:
                set Lead status to <strong>CONVERTED</strong>, create an Opportunity in{' '}
                <strong>QUALIFICATION</strong> stage (<strong>LKR</strong>), log a{' '}
                <strong>CONVERSION</strong> Activity, and write an{' '}
                <strong>audit_logs</strong> entry.
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Company Account Mapping
                </p>
                <div className="flex items-center gap-4 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="companyMode"
                      checked={companyMode === 'new'}
                      onChange={() => setCompanyMode('new')}
                    />
                    <span>Create New Company</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="companyMode"
                      checked={companyMode === 'existing'}
                      onChange={() => setCompanyMode('existing')}
                      disabled={existingCompanies.length === 0}
                    />
                    <span>Link Existing Company</span>
                  </label>
                </div>

                {companyMode === 'new' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <input
                      type="text"
                      required
                      value={convertIndustry}
                      onChange={(e) => setConvertIndustry(e.target.value)}
                      placeholder="Industry *"
                      className="h-9 px-3 text-sm rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      value={convertCity}
                      onChange={(e) => setConvertCity(e.target.value)}
                      placeholder="City (e.g. Colombo)"
                      className="h-9 px-3 text-sm rounded-lg border border-slate-300"
                    />
                  </div>
                ) : (
                  <select
                    value={existingCompanyId}
                    onChange={(e) => setExistingCompanyId(e.target.value)}
                    required
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {existingCompanies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.industry})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Opportunity Title *
                </label>
                <input
                  type="text"
                  required
                  value={opportunityTitle}
                  onChange={(e) => setOpportunityTitle(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Estimated Deal Value (LKR) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={convertEstLkr}
                    onChange={(e) => setConvertEstLkr(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Expected Close Date
                  </label>
                  <input
                    type="date"
                    value={expectedCloseDate}
                    onChange={(e) => setExpectedCloseDate(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConvertTarget(null)}
                  disabled={converting}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={converting}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {converting ? 'Converting...' : 'Confirm Conversion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeactivateModal
        isOpen={Boolean(deactivateTarget)}
        title="Deactivate Lead"
        recordName={deactivateTarget?.companyName ?? ''}
        submitting={deactivating}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={() => void handleConfirmDeactivate()}
      />
    </div>
  );
}
