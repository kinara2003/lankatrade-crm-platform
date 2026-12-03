import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Clock,
  Edit3,
  KanbanSquare,
  List,
  Plus,
  PowerOff,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { AiFollowUpAssistantPanel } from '../components/AiFollowUpAssistantPanel';
import { ConfirmDeactivateModal } from '../components/ConfirmDeactivateModal';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatDate, formatDateTime, formatLkr } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { CompanyListItem } from '../types/company';
import {
  OpportunityItem,
  OpportunityStage,
  OpportunityTotals,
  StageSummary,
} from '../types/opportunity';

const KANBAN_COLUMNS: Array<{
  stage: OpportunityStage;
  label: string;
  defaultProb: number;
  headerAccent: string;
  badgeStyle: string;
}> = [
  {
    stage: 'QUALIFICATION',
    label: 'Qualification',
    defaultProb: 20,
    headerAccent: 'border-t-blue-600',
    badgeStyle: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    stage: 'NEEDS_ANALYSIS',
    label: 'Needs Analysis',
    defaultProb: 40,
    headerAccent: 'border-t-indigo-600',
    badgeStyle: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    stage: 'PROPOSAL',
    label: 'Proposal',
    defaultProb: 60,
    headerAccent: 'border-t-amber-500',
    badgeStyle: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    stage: 'NEGOTIATION',
    label: 'Negotiation',
    defaultProb: 80,
    headerAccent: 'border-t-orange-500',
    badgeStyle: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  {
    stage: 'WON',
    label: 'Won',
    defaultProb: 100,
    headerAccent: 'border-t-emerald-600',
    badgeStyle: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    stage: 'LOST',
    label: 'Lost',
    defaultProb: 0,
    headerAccent: 'border-t-rose-600',
    badgeStyle: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

const STAGE_BADGE_MAP = Object.fromEntries(
  KANBAN_COLUMNS.map((c) => [c.stage, c.badgeStyle])
) as Record<OpportunityStage, string>;

const LOST_REASON_PRESETS = [
  'Price / Margin variance vs. competitor',
  'Competitor offered 60-day credit terms',
  'Stock lead time exceeded client SLA',
  'Budget frozen / Project cancelled',
  'Other (specify below)',
];

interface OpportunityFormState {
  title: string;
  companyId: string;
  stage: OpportunityStage;
  dealValue: string;
  probability: string;
  expectedCloseDate: string;
  wonLostDate: string;
  lostReason: string;
  ownerId: string;
}

const EMPTY_FORM: OpportunityFormState = {
  title: '',
  companyId: '',
  stage: 'QUALIFICATION',
  dealValue: '500000',
  probability: '20',
  expectedCloseDate: '',
  wonLostDate: '',
  lostReason: '',
  ownerId: '',
};

export function OpportunitiesPage() {
  const { user } = useAuth();
  const canGovern = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<OpportunityStage | ''>('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | 'all'>('true');

  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [stageSummaries, setStageSummaries] = useState<StageSummary[]>([]);
  const [totals, setTotals] = useState<OpportunityTotals>({
    openPipelineLkr: 0,
    weightedPipelineLkr: 0,
    wonRevenueLkr: 0,
    totalCount: 0,
  });

  const [owners, setOwners] = useState<AuthUser[]>([]);
  const [companies, setCompanies] = useState<CompanyListItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draggedOpp, setDraggedOpp] = useState<OpportunityItem | null>(null);

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<OpportunityItem | null>(null);
  const [form, setForm] = useState<OpportunityFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Guided WON modal
  const [wonTarget, setWonTarget] = useState<OpportunityItem | null>(null);
  const [wonDealValue, setWonDealValue] = useState('');
  const [wonDate, setWonDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [wonError, setWonError] = useState<string | null>(null);
  const [closingWon, setClosingWon] = useState(false);

  // Guided LOST modal
  const [lostTarget, setLostTarget] = useState<OpportunityItem | null>(null);
  const [lostPreset, setLostPreset] = useState(LOST_REASON_PRESETS[0]);
  const [lostDetails, setLostDetails] = useState('');
  const [lostError, setLostError] = useState<string | null>(null);
  const [closingLost, setClosingLost] = useState(false);

  // Soft-delete modal
  const [deactivateTarget, setDeactivateTarget] = useState<OpportunityItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  // Detail & AI Assistant Drawer
  const [detailOppId, setDetailOppId] = useState<string | null>(null);
  const [oppDetail, setOppDetail] = useState<
    | (OpportunityItem & {
        activities: Array<{
          id: string;
          type: string;
          subject: string;
          summary: string | null;
          occurredAt: string;
          user: { id: string; name: string };
        }>;
      })
    | null
  >(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadOppDetail = useCallback(async (oppId: string) => {
    setDetailOppId(oppId);
    setDetailLoading(true);
    try {
      const res = await apiRequest<
        OpportunityItem & {
          activities: Array<{
            id: string;
            type: string;
            subject: string;
            summary: string | null;
            occurredAt: string;
            user: { id: string; name: string };
          }>;
        }
      >(`/opportunities/${oppId}`);
      setOppDetail(res.data);
    } catch {
      setOppDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    apiRequest<{ items: CompanyListItem[] }>('/companies?limit=100&isActive=true')
      .then((res) => setCompanies(res.data.items))
      .catch(() => setCompanies([]));

    if (canGovern) {
      apiRequest<AuthUser[]>('/users?isActive=true')
        .then((res) => setOwners(res.data))
        .catch(() => setOwners([]));
    }
  }, [canGovern]);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        limit: '100',
        isActive: canGovern ? activeFilter : 'true',
      });
      if (search.trim()) params.set('search', search.trim());
      if (viewMode === 'table' && stageFilter) params.set('stage', stageFilter);
      if (canGovern && ownerFilter) params.set('ownerId', ownerFilter);

      const res = await apiRequest<{
        items: OpportunityItem[];
        stageSummaries: StageSummary[];
        totals: OpportunityTotals;
      }>(`/opportunities?${params.toString()}`);

      setOpportunities(res.data.items);
      setStageSummaries(res.data.stageSummaries);
      setTotals(res.data.totals);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load opportunities.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, stageFilter, ownerFilter, activeFilter, viewMode, canGovern]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchOpportunities();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchOpportunities]);

  const handleStageTransition = async (
    opp: OpportunityItem,
    nextStage: OpportunityStage
  ) => {
    if (!opp.isActive || opp.stage === nextStage) return;

    if (nextStage === 'WON') {
      setWonTarget(opp);
      setWonDealValue(String(opp.dealValue || opp.estimatedValue || ''));
      setWonDate(new Date().toISOString().slice(0, 10));
      setWonError(null);
      return;
    }

    if (nextStage === 'LOST') {
      setLostTarget(opp);
      setLostPreset(LOST_REASON_PRESETS[0]);
      setLostDetails('');
      setLostError(null);
      return;
    }

    setError(null);
    try {
      await apiRequest(`/opportunities/${opp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: nextStage }),
      });
      await fetchOpportunities();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to update stage.'
      );
    }
  };

  const handleConfirmWon = async (e: FormEvent) => {
    e.preventDefault();
    if (!wonTarget) return;
    setWonError(null);

    const val = Number(wonDealValue);
    if (!Number.isFinite(val) || val <= 0 || !wonDate) {
      setWonError('dealValue (> 0 LKR) and wonLostDate are required to close a WON deal.');
      return;
    }

    setClosingWon(true);
    try {
      await apiRequest(`/opportunities/${wonTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage: 'WON',
          dealValue: val,
          wonLostDate: wonDate,
        }),
      });
      setWonTarget(null);
      await fetchOpportunities();
    } catch (err) {
      setWonError(err instanceof ApiClientError ? err.message : 'Failed to close deal.');
    } finally {
      setClosingWon(false);
    }
  };

  const handleConfirmLost = async (e: FormEvent) => {
    e.preventDefault();
    if (!lostTarget) return;
    setLostError(null);

    const reason =
      lostPreset === 'Other (specify below)'
        ? lostDetails.trim()
        : lostDetails.trim()
          ? `${lostPreset}: ${lostDetails.trim()}`
          : lostPreset;

    if (reason.length < 3) {
      setLostError('A non-empty lostReason is required when marking an opportunity LOST.');
      return;
    }

    setClosingLost(true);
    try {
      await apiRequest(`/opportunities/${lostTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage: 'LOST',
          lostReason: reason,
        }),
      });
      setLostTarget(null);
      await fetchOpportunities();
    } catch (err) {
      setLostError(err instanceof ApiClientError ? err.message : 'Failed to mark lost.');
    } finally {
      setClosingLost(false);
    }
  };

  const openCreateModal = () => {
    setEditingOpp(null);
    setForm({
      ...EMPTY_FORM,
      companyId: companies[0]?.id ?? '',
      ownerId: user?.id ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (opp: OpportunityItem) => {
    setEditingOpp(opp);
    setForm({
      title: opp.title,
      companyId: opp.companyId,
      stage: opp.stage,
      dealValue: String(opp.dealValue ?? opp.estimatedValue),
      probability: String(opp.probability),
      expectedCloseDate: opp.expectedCloseDate ? opp.expectedCloseDate.slice(0, 10) : '',
      wonLostDate: opp.wonLostDate ? opp.wonLostDate.slice(0, 10) : '',
      lostReason: opp.lostReason ?? '',
      ownerId: opp.ownerId,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveOpportunity = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      const payload = {
        title: form.title.trim(),
        companyId: form.companyId,
        stage: form.stage,
        dealValue: Number(form.dealValue),
        estimatedValue: Number(form.dealValue),
        probability: Number(form.probability),
        expectedCloseDate: form.expectedCloseDate || null,
        ...(form.stage === 'WON' ? { wonLostDate: form.wonLostDate || null } : {}),
        ...(form.stage === 'LOST' ? { lostReason: form.lostReason.trim() || null } : {}),
        ...(canGovern && form.ownerId ? { ownerId: form.ownerId } : {}),
      };

      if (editingOpp) {
        await apiRequest(`/opportunities/${editingOpp.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/opportunities', {
          method: 'POST',
          body: JSON.stringify({ ...payload, currency: 'LKR' }),
        });
      }

      setModalOpen(false);
      await fetchOpportunities();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Unable to save opportunity.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await apiRequest(`/opportunities/${deactivateTarget.id}/deactivate`, {
        method: 'PATCH',
      });
      setDeactivateTarget(null);
      await fetchOpportunities();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to deactivate opportunity.'
      );
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pipeline Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Pipeline (LKR)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatLkr(totals.openPipelineLkr)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Weighted Pipeline (LKR)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-blue-900">
            {formatLkr(totals.weightedPipelineLkr)}
          </p>
          <p className="text-[11px] text-slate-400">dealValue × (probability / 100)</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Won Revenue (LKR)
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatLkr(totals.wonRevenueLkr)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Opportunities
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {totals.totalCount}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-blue-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KanbanSquare className="h-3.5 w-3.5" />
              <span>Kanban Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                viewMode === 'table'
                  ? 'bg-blue-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Table View</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>New Opportunity</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search opportunity title or company..."
              className="w-full h-10 pl-9 pr-3 text-sm rounded-lg border border-slate-300"
            />
          </div>

          {viewMode === 'table' && (
            <div className="md:col-span-3">
              <select
                value={stageFilter}
                onChange={(e) =>
                  setStageFilter(e.target.value as OpportunityStage | '')
                }
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Stages</option>
                {KANBAN_COLUMNS.map((c) => (
                  <option key={c.stage} value={c.stage}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {canGovern && (
            <>
              <div className="md:col-span-2">
                <select
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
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
                  onChange={(e) =>
                    setActiveFilter(e.target.value as 'true' | 'false' | 'all')
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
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
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content: Kanban or Table */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : viewMode === 'kanban' ? (
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-6 gap-4 min-w-[1320px]">
            {KANBAN_COLUMNS.map((col) => {
              const summary = stageSummaries.find((s) => s.stage === col.stage);
              const columnCards = opportunities.filter((o) => o.stage === col.stage);

              return (
                <div
                  key={col.stage}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedOpp) {
                      void handleStageTransition(draggedOpp, col.stage);
                      setDraggedOpp(null);
                    }
                  }}
                  className={`bg-slate-100/80 border border-slate-200 border-t-4 ${col.headerAccent} rounded-xl p-3 flex flex-col min-h-[520px]`}
                >
                  <div className="pb-3 border-b border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        {col.label}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white text-slate-700 border border-slate-200">
                        {summary?.count ?? columnCards.length}
                      </span>
                    </div>
                    <p className="text-xs font-bold tabular-nums text-slate-900">
                      {formatLkr(summary?.totalLkr ?? 0)}
                    </p>
                    <p className="text-[11px] font-medium tabular-nums text-blue-900">
                      Weighted: {formatLkr(summary?.weightedLkr ?? 0)}
                    </p>
                  </div>

                  <div className="mt-3 space-y-2.5 flex-1">
                    {columnCards.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-300 rounded-lg">
                        Drop deal here
                      </div>
                    ) : (
                      columnCards.map((opp) => (
                        <div
                          key={opp.id}
                          draggable={opp.isActive}
                          onDragStart={() => setDraggedOpp(opp)}
                          className={`bg-white border border-slate-200 rounded-lg p-3 shadow-xs space-y-2 ${
                            opp.isActive ? 'cursor-grab active:cursor-grabbing' : 'opacity-60'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => void loadOppDetail(opp.id)}
                              className="text-left text-xs font-bold text-slate-900 hover:text-blue-900 leading-snug"
                            >
                              {opp.title}
                            </button>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => void loadOppDetail(opp.id)}
                                className="p-1 text-blue-700 hover:text-blue-900"
                                title="AI Follow-Up Assistant"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(opp)}
                                className="p-1 text-slate-400 hover:text-blue-900"
                                title="Edit Opportunity"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              {canGovern && opp.isActive && (
                                <button
                                  type="button"
                                  onClick={() => setDeactivateTarget(opp)}
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                  title="Deactivate"
                                >
                                  <PowerOff className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <Link
                            to={`/companies/${opp.companyId}`}
                            className="block text-[11px] font-medium text-blue-900 hover:underline truncate"
                          >
                            {opp.company.name}
                          </Link>

                          <div className="pt-1 border-t border-slate-100 space-y-0.5">
                            <p className="text-xs font-bold tabular-nums text-slate-900">
                              {formatLkr(opp.dealValue)}
                            </p>
                            <p className="text-[11px] tabular-nums text-slate-500">
                              {opp.probability}% • Weighted: {formatLkr(opp.weightedValue)}
                            </p>
                          </div>

                          {opp.stage === 'LOST' && opp.lostReason && (
                            <p className="text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded">
                              {opp.lostReason}
                            </p>
                          )}

                          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                            <span>{opp.owner.name}</span>
                            <span>
                              {opp.wonLostDate
                                ? formatDate(opp.wonLostDate)
                                : formatDate(opp.expectedCloseDate)}
                            </span>
                          </div>

                          {opp.isActive && (
                            <select
                              aria-label={`Move ${opp.title} stage`}
                              value={opp.stage}
                              onChange={(e) =>
                                void handleStageTransition(
                                  opp,
                                  e.target.value as OpportunityStage
                                )
                              }
                              className="w-full h-7 px-2 text-[11px] rounded border border-slate-200 bg-slate-50"
                            >
                              {KANBAN_COLUMNS.map((c) => (
                                <option key={c.stage} value={c.stage}>
                                  Move to: {c.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Opportunity & Company</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Deal Value (LKR)</th>
                  <th className="py-3 px-4 text-right">Prob.</th>
                  <th className="py-3 px-4 text-right">Weighted (LKR)</th>
                  <th className="py-3 px-4">Close / Lost Details</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {opportunities.map((opp) => (
                  <tr key={opp.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => void loadOppDetail(opp.id)}
                        className="text-left font-semibold text-slate-900 hover:text-blue-900"
                      >
                        {opp.title}
                      </button>
                      <Link
                        to={`/companies/${opp.companyId}`}
                        className="block text-xs text-blue-900 hover:underline"
                      >
                        {opp.company.name}
                      </Link>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          STAGE_BADGE_MAP[opp.stage] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {opp.stage}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-slate-900">
                      {formatLkr(opp.dealValue)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                      {opp.probability}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-blue-900">
                      {formatLkr(opp.weightedValue)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {opp.stage === 'WON' && (
                        <span>Won: {formatDate(opp.wonLostDate)}</span>
                      )}
                      {opp.stage === 'LOST' && (
                        <span className="text-rose-700">{opp.lostReason}</span>
                      )}
                      {opp.stage !== 'WON' && opp.stage !== 'LOST' && (
                        <span>Expected: {formatDate(opp.expectedCloseDate)}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{opp.owner.name}</td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {opp.isActive && (
                          <select
                            aria-label={`Change stage for ${opp.title}`}
                            value={opp.stage}
                            onChange={(e) =>
                              void handleStageTransition(
                                opp,
                                e.target.value as OpportunityStage
                              )
                            }
                            className="h-8 px-2 text-xs rounded border border-slate-300 bg-white"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c.stage} value={c.stage}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => void loadOppDetail(opp.id)}
                          className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50"
                          title="AI Follow-Up Assistant"
                        >
                          <Sparkles className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(opp)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {canGovern && opp.isActive && (
                          <button
                            type="button"
                            onClick={() => setDeactivateTarget(opp)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Deactivate"
                          >
                            <PowerOff className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guided WON Closure Modal */}
      {wonTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Mark Opportunity as WON
                  </h3>
                  <p className="text-xs text-slate-500">{wonTarget.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWonTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {wonError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {wonError}
              </div>
            )}

            <form onSubmit={handleConfirmWon} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Final Deal Value (LKR) *
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={wonDealValue}
                  onChange={(e) => setWonDealValue(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Won Close Date *
                </label>
                <input
                  type="date"
                  required
                  value={wonDate}
                  onChange={(e) => setWonDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setWonTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={closingWon}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {closingWon ? 'Closing...' : 'Confirm WON (100%)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Guided LOST Closure Modal */}
      {lostTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                  <XCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Mark Opportunity as LOST
                  </h3>
                  <p className="text-xs text-slate-500">{lostTarget.title}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLostTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {lostError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {lostError}
              </div>
            )}

            <form onSubmit={handleConfirmLost} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Primary Lost Reason *
                </label>
                <select
                  value={lostPreset}
                  onChange={(e) => setLostPreset(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {LOST_REASON_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Additional Details {lostPreset === 'Other (specify below)' ? '*' : '(Optional)'}
                </label>
                <textarea
                  rows={3}
                  required={lostPreset === 'Other (specify below)'}
                  value={lostDetails}
                  onChange={(e) => setLostDetails(e.target.value)}
                  placeholder="Capture competitor quote or terms context..."
                  className="w-full p-2.5 text-sm rounded-lg border border-slate-300"
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setLostTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={closingLost}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {closingLost ? 'Saving...' : 'Confirm LOST (0%)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Opportunity Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingOpp ? 'Edit Opportunity' : 'New Wholesale Opportunity'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveOpportunity} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Opportunity Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Colombo HQ Network Switch Supply"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Client Company *
                </label>
                <select
                  required
                  value={form.companyId}
                  onChange={(e) => setForm({ ...form, companyId: e.target.value })}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">Select company...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Stage
                  </label>
                  <select
                    value={form.stage}
                    onChange={(e) => {
                      const next = e.target.value as OpportunityStage;
                      const def =
                        KANBAN_COLUMNS.find((c) => c.stage === next)?.defaultProb ?? 20;
                      setForm({ ...form, stage: next, probability: String(def) });
                    }}
                    className="w-full h-10 px-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {KANBAN_COLUMNS.map((c) => (
                      <option key={c.stage} value={c.stage}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Deal Value (LKR) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.01"
                    required
                    value={form.dealValue}
                    onChange={(e) => setForm({ ...form, dealValue: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Prob. (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={form.probability}
                    onChange={(e) => setForm({ ...form, probability: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Expected Close Date
                </label>
                <input
                  type="date"
                  value={form.expectedCloseDate}
                  onChange={(e) =>
                    setForm({ ...form, expectedCloseDate: e.target.value })
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              {form.stage === 'WON' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Won Close Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.wonLostDate}
                    onChange={(e) => setForm({ ...form, wonLostDate: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              )}

              {form.stage === 'LOST' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Lost Reason *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.lostReason}
                    onChange={(e) => setForm({ ...form, lostReason: e.target.value })}
                    placeholder="Reason deal was lost"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              )}

              {canGovern && owners.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Owner
                  </label>
                  <select
                    value={form.ownerId}
                    onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {saving ? 'Saving...' : editingOpp ? 'Save Changes' : 'Create Opportunity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeactivateModal
        isOpen={Boolean(deactivateTarget)}
        title="Deactivate Opportunity"
        recordName={deactivateTarget?.title ?? ''}
        submitting={deactivating}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={() => void handleConfirmDeactivate()}
      />

      {/* Opportunity Detail & AI Follow-Up Assistant Drawer */}
      {detailOppId && (
        <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white w-full max-w-xl h-full overflow-y-auto shadow-2xl border-l border-slate-200 p-6 flex flex-col gap-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
                  Opportunity Detail & AI Assistant
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  {oppDetail?.title || 'Loading...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailOppId(null);
                  setOppDetail(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading || !oppDetail ? (
              <div className="space-y-3">
                <div className="h-24 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-64 bg-slate-100 rounded-xl animate-pulse" />
              </div>
            ) : (
              <>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <Link
                      to={`/companies/${oppDetail.companyId}`}
                      className="text-sm font-bold text-blue-900 hover:underline"
                    >
                      {oppDetail.company.name}
                    </Link>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-semibold border ${
                        STAGE_BADGE_MAP[oppDetail.stage] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {oppDetail.stage}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                    <div>
                      <p className="text-slate-500">Deal Value</p>
                      <p className="font-bold tabular-nums text-slate-900">
                        {formatLkr(oppDetail.dealValue)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Probability</p>
                      <p className="font-bold tabular-nums text-slate-900">
                        {oppDetail.probability}%
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Weighted</p>
                      <p className="font-bold tabular-nums text-blue-900">
                        {formatLkr(oppDetail.weightedValue)}
                      </p>
                    </div>
                  </div>
                </div>

                <AiFollowUpAssistantPanel
                  key={oppDetail.id}
                  targetType="OPPORTUNITY"
                  targetId={oppDetail.id}
                  onApproved={() => void loadOppDetail(oppDetail.id)}
                />

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 mb-3">
                    Recent Activities ({oppDetail.activities.length})
                  </h4>
                  {oppDetail.activities.length === 0 ? (
                    <p className="text-xs text-slate-500">No activities logged yet.</p>
                  ) : (
                    <ol className="space-y-3 border-l border-slate-200 pl-4">
                      {oppDetail.activities.map((act) => (
                        <li key={act.id} className="text-xs">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            <Clock className="h-2.5 w-2.5" />
                            {act.type}
                          </span>
                          <span className="ml-2 text-slate-400">
                            {formatDateTime(act.occurredAt)}
                          </span>
                          <p className="mt-1 font-semibold text-slate-900">{act.subject}</p>
                          {act.summary && (
                            <p className="text-slate-600 whitespace-pre-line">{act.summary}</p>
                          )}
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
    </div>
  );
}
