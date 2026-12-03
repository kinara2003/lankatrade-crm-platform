import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  Briefcase,
  Building2,
  Percent,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatLkr } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { DashboardMetricsResponse } from '../types/analytics';

function formatCompactLkr(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return String(value);
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="h-[260px] flex items-center justify-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-xs text-slate-500">
      {message}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const canFilterTeam = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [employees, setEmployees] = useState<AuthUser[]>([]);

  const [data, setData] = useState<DashboardMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canFilterTeam) return;
    apiRequest<AuthUser[]>('/users?isActive=true')
      .then((res) => setEmployees(res.data))
      .catch(() => setEmployees([]));
  }, [canFilterTeam]);

  const fetchMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (canFilterTeam && ownerId) params.set('ownerId', ownerId);

      const qs = params.toString();
      const res = await apiRequest<DashboardMetricsResponse>(
        `/dashboard/metrics${qs ? `?${qs}` : ''}`
      );
      setData(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load dashboard metrics.'
      );
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, ownerId, canFilterTeam]);

  useEffect(() => {
    void fetchMetrics();
  }, [fetchMetrics]);

  const applyPreset = (days: number | 'ytd' | 'all') => {
    if (days === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const today = new Date();
    const end = today.toISOString().slice(0, 10);
    if (days === 'ytd') {
      setStartDate(`${today.getFullYear()}-01-01`);
      setEndDate(end);
      return;
    }
    const start = new Date(today.getTime() - days * 86_400_000);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end);
  };

  const kpis = data?.kpis;
  const charts = data?.charts;

  const kpiCards = kpis
    ? [
        {
          label: 'Total Active Companies',
          value: String(kpis.totalActiveCompanies),
          icon: Building2,
          tone: 'text-blue-900 bg-blue-50 border-blue-200',
        },
        {
          label: 'Total Active Contacts',
          value: String(kpis.totalActiveContacts),
          icon: Users,
          tone: 'text-slate-700 bg-slate-100 border-slate-200',
        },
        {
          label: 'New Leads',
          value: String(kpis.newLeads),
          icon: Target,
          tone: 'text-blue-700 bg-blue-50 border-blue-200',
        },
        {
          label: 'Qualified Leads',
          value: String(kpis.qualifiedLeads),
          icon: UserCheck,
          tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        },
        {
          label: 'Open Opportunities',
          value: String(kpis.openOpportunities),
          icon: Briefcase,
          tone: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        },
        {
          label: 'Open Pipeline Value (LKR)',
          value: formatLkr(kpis.openPipelineValueLkr),
          icon: TrendingUp,
          tone: 'text-blue-900 bg-blue-50 border-blue-200',
        },
        {
          label: 'Won Revenue (LKR)',
          value: formatLkr(kpis.wonRevenueLkr),
          icon: Award,
          tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        },
        {
          label: 'Lead Conversion Rate',
          value: `${kpis.leadConversionRate}%`,
          icon: Percent,
          tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        },
        {
          label: 'Overdue Tasks',
          value: String(kpis.overdueTasks),
          icon: AlertTriangle,
          tone:
            kpis.overdueTasks > 0
              ? 'text-rose-700 bg-rose-50 border-rose-200'
              : 'text-slate-700 bg-slate-100 border-slate-200',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header & Date/Scope Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200">
            {data?.scope === 'PERSONAL'
              ? 'Personal Pipeline Scope'
              : data?.scope === 'FILTERED_EMPLOYEE'
                ? 'Filtered Employee Scope'
                : 'Company-Wide Team Scope'}
          </span>
          <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
            Executive & Team Operations Analytics (LKR)
          </h2>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { label: 'All Time', val: 'all' },
                { label: '30d', val: 30 },
                { label: '90d', val: 90 },
                { label: 'YTD', val: 'ytd' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.val)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 px-2.5 text-xs rounded-lg border border-slate-300"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 px-2.5 text-xs rounded-lg border border-slate-300"
            />
          </div>

          {canFilterTeam && (
            <div>
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Employee Scope
              </label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="h-9 px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Team Members</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchMetrics()}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* 9 KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`h-11 w-11 rounded-xl border flex items-center justify-center shrink-0 ${card.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5 Recharts Visualizations */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        charts && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Chart 1: Monthly Won Revenue */}
            <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                1. Monthly Won Revenue (LKR)
              </h3>
              {charts.monthlyWonRevenue.length === 0 ? (
                <EmptyChart message="No WON deals recorded in selected period." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={charts.monthlyWonRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis
                      tickFormatter={formatCompactLkr}
                      tick={{ fontSize: 12, fill: '#475569' }}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatLkr(val), 'Won Revenue']}
                    />
                    <Area
                      type="monotone"
                      dataKey="wonRevenueLkr"
                      stroke="#059669"
                      fill="#D1FAE5"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Chart 2: Leads by Source */}
            <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                2. Leads by Source
              </h3>
              {charts.leadsBySource.length === 0 ? (
                <EmptyChart message="No leads in selected period." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={charts.leadsBySource}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="source" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Leads" fill="#1E3A8A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Chart 3: Opportunities by Stage */}
            <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                3. Opportunities by Stage (LKR)
              </h3>
              {charts.opportunitiesByStage.every((s) => s.count === 0) ? (
                <EmptyChart message="No opportunities in selected period." />
              ) : (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={charts.opportunitiesByStage} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      type="number"
                      tickFormatter={formatCompactLkr}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={120}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <Tooltip formatter={(val: number) => formatLkr(val)} />
                    <Bar
                      dataKey="totalLkr"
                      name="Total LKR"
                      fill="#2563EB"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Chart 4: Weighted vs. Total Pipeline Value */}
            <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                4. Weighted vs. Total Open Pipeline (LKR)
              </h3>
              {charts.weightedVsTotalPipeline.every((s) => s.totalLkr === 0) ? (
                <EmptyChart message="No open pipeline deals in selected period." />
              ) : (
                <ResponsiveContainer width="100%" height={270}>
                  <BarChart data={charts.weightedVsTotalPipeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#475569' }} />
                    <YAxis
                      tickFormatter={formatCompactLkr}
                      tick={{ fontSize: 11, fill: '#475569' }}
                    />
                    <Tooltip formatter={(val: number) => formatLkr(val)} />
                    <Legend />
                    <Bar
                      dataKey="totalLkr"
                      name="Total Pipeline (LKR)"
                      fill="#1E3A8A"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="weightedLkr"
                      name="Weighted Value (LKR)"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Chart 5: Task Completion by Employee */}
            <div className="xl:col-span-12 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
              <h3 className="text-base font-semibold text-slate-900 mb-4">
                5. Task Completion & Overdue SLA by Employee
              </h3>
              {charts.taskCompletionByEmployee.length === 0 ? (
                <EmptyChart message="No task records in selected period." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={charts.taskCompletionByEmployee}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="employeeName"
                      tick={{ fontSize: 12, fill: '#475569' }}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Bar
                      dataKey="completedCount"
                      name="Completed"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="openCount"
                      name="Open (On Track)"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="overdueCount"
                      name="Overdue"
                      fill="#E11D48"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
