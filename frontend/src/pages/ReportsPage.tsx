import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Download, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest, downloadCsv } from '../lib/api';
import { formatLkr } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import {
  EmployeeActivityReportRow,
  LeadReportRow,
  OpportunityReportRow,
  OverdueTaskReportRow,
} from '../types/analytics';

type ReportTab = 'leads' | 'opportunities' | 'employee-activity' | 'overdue-tasks';

export function ReportsPage() {
  const { user } = useAuth();
  const canFilterTeam = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [tab, setTab] = useState<ReportTab>('leads');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [employees, setEmployees] = useState<AuthUser[]>([]);

  const [rows, setRows] = useState<unknown[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canFilterTeam) return;
    apiRequest<AuthUser[]>('/users?isActive=true')
      .then((res) => setEmployees(res.data))
      .catch(() => setEmployees([]));
  }, [canFilterTeam]);

  const buildQueryParams = useCallback(
    (format: 'json' | 'csv') => {
      const params = new URLSearchParams({ format });
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      if (tab === 'leads' && statusFilter) params.set('status', statusFilter);
      if (tab === 'opportunities' && statusFilter) params.set('stage', statusFilter);
      if (tab === 'overdue-tasks' && statusFilter) params.set('priority', statusFilter);

      if (canFilterTeam && ownerFilter) {
        if (tab === 'overdue-tasks') params.set('assignedToId', ownerFilter);
        else params.set('ownerId', ownerFilter);
      }

      return params.toString();
    },
    [tab, startDate, endDate, statusFilter, ownerFilter, canFilterTeam]
  );

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQueryParams('json');
      const res = await apiRequest<unknown[]>(`/reports/${tab}?${qs}`);
      setRows(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load report data.'
      );
    } finally {
      setLoading(false);
    }
  }, [tab, buildQueryParams]);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    setError(null);
    try {
      const qs = buildQueryParams('csv');
      await downloadCsv(`/reports/${tab}?${qs}`, `lankatrade-${tab}-report.csv`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'leads', label: 'Lead Reports' },
                { id: 'opportunities', label: 'Opportunity Reports' },
                { id: 'employee-activity', label: 'Employee Activity Reports' },
                { id: 'overdue-tasks', label: 'Overdue Task Reports' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setStatusFilter('');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  tab === t.id
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exporting || loading}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-slate-300"
            />
          </div>

          {tab !== 'employee-activity' && (
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                {tab === 'leads'
                  ? 'Lead Status'
                  : tab === 'opportunities'
                    ? 'Stage'
                    : 'Priority'}
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All</option>
                {tab === 'leads' &&
                  ['NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                {tab === 'opportunities' &&
                  [
                    'QUALIFICATION',
                    'NEEDS_ANALYSIS',
                    'PROPOSAL',
                    'NEGOTIATION',
                    'WON',
                    'LOST',
                  ].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                {tab === 'overdue-tasks' &&
                  ['URGENT', 'HIGH', 'MEDIUM', 'LOW'].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
              </select>
            </div>
          )}

          {canFilterTeam && (
            <div className="md:col-span-3">
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Employee
              </label>
              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          <AlertCircle className="h-4 w-4 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center">
            <FileSpreadsheet className="h-10 w-10 text-slate-400 mx-auto" />
            <p className="mt-2 text-sm text-slate-500">
              No report rows match the selected filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {tab === 'leads' && (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Estimated (LKR)</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(rows as LeadReportRow[]).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{r.companyName}</td>
                      <td className="py-3 px-4 text-slate-600">{r.contactName}</td>
                      <td className="py-3 px-4 text-slate-600">{r.source}</td>
                      <td className="py-3 px-4 font-semibold text-xs">{r.status}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {formatLkr(r.estimatedValueLkr)}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{r.ownerName}</td>
                      <td className="py-3 px-4 text-slate-500 text-xs">{r.createdAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'opportunities' && (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Opportunity</th>
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Stage</th>
                    <th className="py-3 px-4 text-right">Deal Value (LKR)</th>
                    <th className="py-3 px-4 text-right">Prob.</th>
                    <th className="py-3 px-4 text-right">Weighted (LKR)</th>
                    <th className="py-3 px-4">Owner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(rows as OpportunityReportRow[]).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{r.title}</td>
                      <td className="py-3 px-4 text-slate-600">{r.companyName}</td>
                      <td className="py-3 px-4 font-semibold text-xs">{r.stage}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {formatLkr(r.dealValueLkr)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{r.probability}%</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-blue-900">
                        {formatLkr(r.weightedValueLkr)}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{r.ownerName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'employee-activity' && (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Companies</th>
                    <th className="py-3 px-4 text-right">Converted Leads</th>
                    <th className="py-3 px-4 text-right">Won Revenue (LKR)</th>
                    <th className="py-3 px-4 text-right">Completed Tasks</th>
                    <th className="py-3 px-4 text-right">Overdue</th>
                    <th className="py-3 px-4 text-right">Activities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(rows as EmployeeActivityReportRow[]).map((r) => (
                    <tr key={r.employeeId}>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {r.employeeName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{r.role}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{r.activeCompanies}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {r.convertedLeads} / {r.totalLeads}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-emerald-700">
                        {formatLkr(r.wonRevenueLkr)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{r.completedTasks}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-rose-700 font-semibold">
                        {r.overdueTasks}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">{r.activitiesLogged}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {tab === 'overdue-tasks' && (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3 px-4">Task Title</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4 text-right">Days Overdue</th>
                    <th className="py-3 px-4">Assignee</th>
                    <th className="py-3 px-4">Linked Record</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(rows as OverdueTaskReportRow[]).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-medium text-slate-900">{r.title}</td>
                      <td className="py-3 px-4 text-xs font-semibold">{r.priority}</td>
                      <td className="py-3 px-4 text-xs">{r.status}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{r.dueDate}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-rose-700">
                        {r.daysOverdue}d
                      </td>
                      <td className="py-3 px-4 text-slate-700">{r.assigneeName}</td>
                      <td className="py-3 px-4 text-slate-600">{r.linkedRecord}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
