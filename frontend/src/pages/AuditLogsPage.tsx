import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSearch,
  Search,
  X,
} from 'lucide-react';
import { ApiClientError, apiRequest, downloadCsv } from '../lib/api';
import { formatDateTime } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { AuditLogItem } from '../types/analytics';

export function AuditLogsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [entityTypes, setEntityTypes] = useState<string[]>([]);
  const [actors, setActors] = useState<AuthUser[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspectLog, setInspectLog] = useState<AuditLogItem | null>(null);

  useEffect(() => {
    apiRequest<AuthUser[]>('/users')
      .then((res) => setActors(res.data))
      .catch(() => setActors([]));
  }, []);

  const buildParams = useCallback(
    (format: 'json' | 'csv') => {
      const params = new URLSearchParams({
        format,
        page: String(page),
        limit: '25',
      });
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (entityType) params.set('entityType', entityType);
      if (action) params.set('action', action);
      if (actorId) params.set('actorId', actorId);
      if (search.trim()) params.set('search', search.trim());
      return params.toString();
    },
    [page, startDate, endDate, entityType, action, actorId, search]
  );

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        items: AuditLogItem[];
        actions: string[];
        entityTypes: string[];
      }>(`/audit-logs?${buildParams('json')}`);

      setLogs(res.data.items);
      setActions(res.data.actions);
      setEntityTypes(res.data.entityTypes);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load audit logs.'
      );
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLogs();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchLogs]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await downloadCsv(
        `/audit-logs?${buildParams('csv')}`,
        'lankatrade-audit-logs.csv'
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Immutable Audit Logs (ADMIN Only)
            </h2>
            <p className="text-xs text-slate-500">
              Append-only compliance trail across logins, lead conversions, deal closures, task completions, and soft-deletions.
            </p>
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search action, entity, actor..."
              className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-300"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Entities</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Actions</option>
              {actions.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={actorId}
              onChange={(e) => {
                setActorId(e.target.value);
                setPage(1);
              }}
              className="w-full h-9 px-2.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="">All Actors</option>
              {actors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="h-9 px-2 text-xs rounded-lg border border-slate-300"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="h-9 px-2 text-xs rounded-lg border border-slate-300"
            />
          </div>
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
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center">
            <FileSearch className="h-10 w-10 text-slate-400 mx-auto" />
            <p className="mt-2 text-sm text-slate-500">No audit logs match filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-4 text-right">State Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">
                        {log.actor?.name ?? 'System'}
                      </p>
                      <p className="text-[11px] text-slate-500">{log.actor?.role ?? ''}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-300 font-mono">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-semibold text-slate-800">{log.entityType}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {log.entityId || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectLog(log)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-blue-900 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect Diff</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page <strong>{meta.page}</strong> of <strong>{meta.totalPages}</strong> (
            {meta.total} entries)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages}
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-50"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* JSON Diff Drawer / Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 font-mono">
                  {inspectLog.action}
                </h3>
                <p className="text-xs text-slate-500">
                  {inspectLog.entityType} • {formatDateTime(inspectLog.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">
                  Previous State
                </p>
                <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-auto max-h-72">
                  {inspectLog.previousState
                    ? JSON.stringify(inspectLog.previousState, null, 2)
                    : 'null'}
                </pre>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500 mb-1">
                  New State
                </p>
                <pre className="p-3 rounded-lg bg-slate-900 text-emerald-200 text-xs font-mono overflow-auto max-h-72">
                  {inspectLog.newState
                    ? JSON.stringify(inspectLog.newState, null, 2)
                    : 'null'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
