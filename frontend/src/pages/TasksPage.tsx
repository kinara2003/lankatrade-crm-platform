import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MessageSquarePlus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatDateTime } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { CompanyListItem } from '../types/company';
import { LeadItem } from '../types/lead';
import { OpportunityItem } from '../types/opportunity';
import {
  ActivityFeedItem,
  LoggableActivityType,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TaskSummary,
} from '../types/task';

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  URGENT: 'bg-rose-50 text-rose-700 border-rose-200',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-300',
};

const STATUS_BADGE: Record<TaskStatus, string> = {
  TODO: 'bg-blue-50 text-blue-700 border-blue-200',
  PENDING: 'bg-blue-50 text-blue-700 border-blue-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-500 border-slate-300',
};

function isDueToday(iso: string, isOverdue: boolean, status: TaskStatus): boolean {
  if (isOverdue || status === 'COMPLETED' || status === 'CANCELLED') return false;
  const due = new Date(iso);
  const now = new Date();
  return (
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate()
  );
}

interface TaskFormState {
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  assignedToId: string;
  companyId: string;
  leadId: string;
  opportunityId: string;
}

const DEFAULT_DUE_LOCAL = () => {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  return d.toISOString().slice(0, 16);
};

export function TasksPage() {
  const { user } = useAuth();
  const canMonitorTeam = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [activeTab, setActiveTab] = useState<'my' | 'overdue' | 'team' | 'activities'>('my');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [teamOverdueOnly, setTeamOverdueOnly] = useState(false);

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [summary, setSummary] = useState<TaskSummary>({
    myOpenCount: 0,
    overdueCount: 0,
    dueTodayCount: 0,
    completedCount: 0,
    teamOpenCount: 0,
  });
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [activityTypeFilter, setActivityTypeFilter] = useState('');

  const [employees, setEmployees] = useState<AuthUser[]>([]);
  const [companies, setCompanies] = useState<CompanyListItem[]>([]);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [taskForm, setTaskForm] = useState<TaskFormState>({
    title: '',
    description: '',
    priority: 'MEDIUM',
    status: 'TODO',
    dueDate: DEFAULT_DUE_LOCAL(),
    assignedToId: '',
    companyId: '',
    leadId: '',
    opportunityId: '',
  });
  const [taskFormError, setTaskFormError] = useState<string | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  // Activity Logger Modal
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [actType, setActType] = useState<LoggableActivityType>('FOLLOW_UP');
  const [actEntityKind, setActEntityKind] = useState<'company' | 'lead' | 'opportunity'>(
    'company'
  );
  const [actEntityId, setActEntityId] = useState('');
  const [actSubject, setActSubject] = useState('');
  const [actSummary, setActSummary] = useState('');
  const [actError, setActError] = useState<string | null>(null);
  const [savingActivity, setSavingActivity] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: CompanyListItem[] }>('/companies?limit=100&isActive=true'),
      apiRequest<{ items: LeadItem[] }>('/leads?limit=100&isActive=true'),
      apiRequest<{ items: OpportunityItem[] }>('/opportunities?limit=100&isActive=true'),
    ])
      .then(([compRes, leadRes, oppRes]) => {
        setCompanies(compRes.data.items);
        setLeads(leadRes.data.items);
        setOpportunities(oppRes.data.items);
      })
      .catch(() => {});

    if (canMonitorTeam) {
      apiRequest<AuthUser[]>('/users?isActive=true')
        .then((res) => setEmployees(res.data))
        .catch(() => setEmployees([]));
    }
  }, [canMonitorTeam]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const view =
        activeTab === 'team' ? 'team' : activeTab === 'overdue' ? 'overdue' : 'my';
      const params = new URLSearchParams({
        view,
        limit: '50',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter && activeTab !== 'overdue') params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (canMonitorTeam && (activeTab === 'team' || activeTab === 'overdue')) {
        if (employeeFilter) params.set('assignedToId', employeeFilter);
        if (activeTab === 'team' && teamOverdueOnly) params.set('overdue', 'true');
      }

      const res = await apiRequest<{
        items: TaskItem[];
        summary: TaskSummary;
      }>(`/tasks?${params.toString()}`);

      setTasks(res.data.items);
      setSummary(res.data.summary);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    search,
    statusFilter,
    priorityFilter,
    employeeFilter,
    teamOverdueOnly,
    canMonitorTeam,
  ]);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (search.trim()) params.set('search', search.trim());
      if (activityTypeFilter) params.set('type', activityTypeFilter);

      const res = await apiRequest<ActivityFeedItem[]>(
        `/activities?${params.toString()}`
      );
      setActivities(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load activity feed.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, activityTypeFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'activities') {
        void fetchActivities();
      } else {
        void fetchTasks();
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [activeTab, fetchTasks, fetchActivities]);

  const handleQuickComplete = async (task: TaskItem) => {
    if (task.status === 'COMPLETED') return;
    setCompletingId(task.id);
    setError(null);
    try {
      await apiRequest(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED' }),
      });
      await fetchTasks();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to complete task.'
      );
    } finally {
      setCompletingId(null);
    }
  };

  const openCreateTaskModal = () => {
    setEditingTask(null);
    setTaskForm({
      title: '',
      description: '',
      priority: 'MEDIUM',
      status: 'TODO',
      dueDate: DEFAULT_DUE_LOCAL(),
      assignedToId: user?.id ?? '',
      companyId: '',
      leadId: '',
      opportunityId: '',
    });
    setTaskFormError(null);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: TaskItem) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      status: task.status,
      dueDate: new Date(task.dueDate).toISOString().slice(0, 16),
      assignedToId: task.assignedToId,
      companyId: task.companyId ?? '',
      leadId: task.leadId ?? '',
      opportunityId: task.opportunityId ?? '',
    });
    setTaskFormError(null);
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    setTaskFormError(null);
    setSavingTask(true);

    try {
      const payload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        priority: taskForm.priority,
        status: taskForm.status,
        dueDate: new Date(taskForm.dueDate).toISOString(),
        companyId: taskForm.companyId || null,
        leadId: taskForm.leadId || null,
        opportunityId: taskForm.opportunityId || null,
        ...(canMonitorTeam && taskForm.assignedToId
          ? { assignedToId: taskForm.assignedToId }
          : {}),
      };

      if (editingTask) {
        await apiRequest(`/tasks/${editingTask.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setTaskModalOpen(false);
      await fetchTasks();
    } catch (err) {
      setTaskFormError(
        err instanceof ApiClientError ? err.message : 'Unable to save task.'
      );
    } finally {
      setSavingTask(false);
    }
  };

  const openActivityLogger = () => {
    setActType('FOLLOW_UP');
    setActEntityKind('company');
    setActEntityId(companies[0]?.id ?? '');
    setActSubject('');
    setActSummary('');
    setActError(null);
    setActivityModalOpen(true);
  };

  const handleSaveActivity = async (e: FormEvent) => {
    e.preventDefault();
    setActError(null);
    if (!actEntityId) {
      setActError('Please select a target Company, Lead, or Opportunity.');
      return;
    }

    setSavingActivity(true);
    try {
      await apiRequest('/activities', {
        method: 'POST',
        body: JSON.stringify({
          type: actType,
          subject: actSubject.trim(),
          summary: actSummary.trim() || null,
          ...(actEntityKind === 'company' ? { companyId: actEntityId } : {}),
          ...(actEntityKind === 'lead' ? { leadId: actEntityId } : {}),
          ...(actEntityKind === 'opportunity' ? { opportunityId: actEntityId } : {}),
        }),
      });
      setActivityModalOpen(false);
      if (activeTab === 'activities') {
        await fetchActivities();
      } else {
        setActiveTab('activities');
      }
    } catch (err) {
      setActError(
        err instanceof ApiClientError ? err.message : 'Unable to log activity.'
      );
    } finally {
      setSavingActivity(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          className={`rounded-xl p-4 border shadow-xs ${
            summary.overdueCount > 0
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Overdue Tasks
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.overdueCount}</p>
        </div>

        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Due Today
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.dueTodayCount}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            My Open Tasks
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-blue-900">
            {summary.myOpenCount}
          </p>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Completed (Timestamped)
          </p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{summary.completedCount}</p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('my')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                activeTab === 'my'
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              My Tasks ({summary.myOpenCount})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('overdue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                activeTab === 'overdue'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Overdue Tasks ({summary.overdueCount})</span>
            </button>

            {canMonitorTeam && (
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  activeTab === 'team'
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Team Tasks ({summary.teamOpenCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('activities')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                activeTab === 'activities'
                  ? 'bg-blue-900 text-white border-blue-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Activity Feed
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openActivityLogger}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <MessageSquarePlus className="h-4 w-4 text-blue-900" />
              <span>Log Activity</span>
            </button>
            <button
              type="button"
              onClick={openCreateTaskModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'activities'
                  ? 'Search activity subject or summary...'
                  : 'Search task title or linked client...'
              }
              className="w-full h-10 pl-9 pr-3 text-sm rounded-lg border border-slate-300"
            />
          </div>

          {activeTab === 'activities' ? (
            <div className="md:col-span-3">
              <select
                value={activityTypeFilter}
                onChange={(e) => setActivityTypeFilter(e.target.value)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
              >
                <option value="">All Activity Types</option>
                <option value="CALL">CALL</option>
                <option value="EMAIL">EMAIL</option>
                <option value="MEETING">MEETING</option>
                <option value="NOTE">NOTE</option>
                <option value="FOLLOW_UP">FOLLOW_UP</option>
                <option value="STAGE_CHANGE">STAGE_CHANGE</option>
                <option value="CONVERSION">CONVERSION</option>
              </select>
            </div>
          ) : (
            <>
              {activeTab !== 'overdue' && (
                <div className="md:col-span-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as TaskStatus | '')}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              )}

              <div className="md:col-span-2">
                <select
                  value={priorityFilter}
                  onChange={(e) =>
                    setPriorityFilter(e.target.value as TaskPriority | '')
                  }
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">All Priorities</option>
                  <option value="URGENT">URGENT</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </div>

              {canMonitorTeam && (activeTab === 'team' || activeTab === 'overdue') && (
                <>
                  <div className="md:col-span-2">
                    <select
                      value={employeeFilter}
                      onChange={(e) => setEmployeeFilter(e.target.value)}
                      className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="">All Employees</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {activeTab === 'team' && (
                    <label className="md:col-span-2 flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={teamOverdueOnly}
                        onChange={(e) => setTeamOverdueOnly(e.target.checked)}
                        className="rounded border-slate-300 text-rose-600"
                      />
                      <span>Overdue Only</span>
                    </label>
                  )}
                </>
              )}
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

      {/* Main List */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : activeTab === 'activities' ? (
          activities.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No activities logged yet. Click &ldquo;Log Activity&rdquo; to record a call, email, meeting, or follow-up.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {activities.map((act) => (
                <div key={act.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {act.type}
                      </span>
                      <span className="font-semibold text-sm text-slate-900">
                        {act.subject}
                      </span>
                    </div>
                    {act.summary && (
                      <p className="mt-1 text-xs text-slate-600">{act.summary}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>Logged by {act.user.name}</span>
                      {act.company && (
                        <Link
                          to={`/companies/${act.company.id}`}
                          className="text-blue-900 font-medium hover:underline"
                        >
                          Company: {act.company.name}
                        </Link>
                      )}
                      {act.lead && <span>Lead: {act.lead.companyName}</span>}
                      {act.opportunity && <span>Opp: {act.opportunity.title}</span>}
                    </div>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDateTime(act.occurredAt)}
                  </span>
                </div>
              ))}
            </div>
          )
        ) : tasks.length === 0 ? (
          <div className="py-12 text-center">
            <CalendarClock className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No tasks in this view
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create a new follow-up task or adjust your filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {tasks.map((task) => {
              const dueToday = isDueToday(task.dueDate, task.isOverdue, task.status);
              const isCompleted = task.status === 'COMPLETED';
              return (
                <div
                  key={task.id}
                  className={`p-4 flex flex-wrap items-center justify-between gap-4 transition-colors ${
                    task.isOverdue
                      ? 'border-l-4 border-l-rose-500 bg-rose-50/40'
                      : dueToday
                        ? 'border-l-4 border-l-amber-400 bg-amber-50/30'
                        : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={isCompleted || task.status === 'CANCELLED' || completingId === task.id}
                      onClick={() => void handleQuickComplete(task)}
                      aria-label={`Mark "${task.title}" completed`}
                      className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        isCompleted
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 bg-white hover:border-emerald-600'
                      }`}
                    >
                      {isCompleted && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            isCompleted ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                            <AlertTriangle className="h-3 w-3" />
                            OVERDUE
                          </span>
                        )}
                        {dueToday && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                            DUE TODAY
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${PRIORITY_BADGE[task.priority]}`}
                        >
                          {task.priority}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[task.status]}`}
                        >
                          {task.status}
                        </span>
                      </div>

                      {task.description && (
                        <p className="mt-1 text-xs text-slate-600">{task.description}</p>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Due: {formatDateTime(task.dueDate)}
                        </span>
                        <span>Assignee: {task.assignedTo.name}</span>
                        {task.company && (
                          <Link
                            to={`/companies/${task.company.id}`}
                            className="text-blue-900 font-medium hover:underline"
                          >
                            Company: {task.company.name}
                          </Link>
                        )}
                        {task.lead && <span>Lead: {task.lead.companyName}</span>}
                        {task.opportunity && <span>Opp: {task.opportunity.title}</span>}
                        {task.completedAt && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Completed: {formatDateTime(task.completedAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditTaskModal(task)}
                    className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-900"
                    title="Edit Task"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Task Modal */}
      {taskModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingTask ? 'Edit Follow-Up Task' : 'New Follow-Up Task'}
              </h3>
              <button
                type="button"
                onClick={() => setTaskModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {taskFormError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {taskFormError}
              </div>
            )}

            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="e.g. Send revised LKR wholesale quote"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={taskForm.description}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, description: e.target.value })
                  }
                  className="w-full p-2.5 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) =>
                      setTaskForm({
                        ...taskForm,
                        priority: e.target.value as TaskPriority,
                      })
                    }
                    className="w-full h-10 px-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Status
                  </label>
                  <select
                    value={taskForm.status}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, status: e.target.value as TaskStatus })
                    }
                    className="w-full h-10 px-2 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Due Date *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={taskForm.dueDate}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, dueDate: e.target.value })
                    }
                    className="w-full h-10 px-2 text-xs rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Link Company
                  </label>
                  <select
                    value={taskForm.companyId}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, companyId: e.target.value })
                    }
                    className="w-full h-9 px-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Link Lead
                  </label>
                  <select
                    value={taskForm.leadId}
                    onChange={(e) => setTaskForm({ ...taskForm, leadId: e.target.value })}
                    className="w-full h-9 px-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Link Opportunity
                  </label>
                  <select
                    value={taskForm.opportunityId}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, opportunityId: e.target.value })
                    }
                    className="w-full h-9 px-2 text-xs rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canMonitorTeam && employees.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Assign To
                  </label>
                  <select
                    value={taskForm.assignedToId}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, assignedToId: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingTask ? 'Saving...' : editingTask ? 'Save Task' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Logger Modal */}
      {activityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                Log Customer / Pipeline Activity
              </h3>
              <button
                type="button"
                onClick={() => setActivityModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {actError && (
              <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {actError}
              </div>
            )}

            <form onSubmit={handleSaveActivity} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Activity Type *
                  </label>
                  <select
                    value={actType}
                    onChange={(e) => setActType(e.target.value as LoggableActivityType)}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="CALL">CALL</option>
                    <option value="EMAIL">EMAIL</option>
                    <option value="MEETING">MEETING</option>
                    <option value="NOTE">NOTE</option>
                    <option value="FOLLOW_UP">FOLLOW_UP</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Target Record Type *
                  </label>
                  <select
                    value={actEntityKind}
                    onChange={(e) => {
                      const next = e.target.value as 'company' | 'lead' | 'opportunity';
                      setActEntityKind(next);
                      setActEntityId(
                        next === 'company'
                          ? (companies[0]?.id ?? '')
                          : next === 'lead'
                            ? (leads[0]?.id ?? '')
                            : (opportunities[0]?.id ?? '')
                      );
                    }}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="company">Company</option>
                    <option value="lead">Lead</option>
                    <option value="opportunity">Opportunity</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Select {actEntityKind} *
                </label>
                <select
                  required
                  value={actEntityId}
                  onChange={(e) => setActEntityId(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white"
                >
                  {actEntityKind === 'company' &&
                    companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  {actEntityKind === 'lead' &&
                    leads.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.companyName} ({l.contactName})
                      </option>
                    ))}
                  {actEntityKind === 'opportunity' &&
                    opportunities.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={actSubject}
                  onChange={(e) => setActSubject(e.target.value)}
                  placeholder="e.g. Follow-up call on Q1 printer quotation"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Notes / Summary
                </label>
                <textarea
                  rows={3}
                  value={actSummary}
                  onChange={(e) => setActSummary(e.target.value)}
                  className="w-full p-2.5 text-sm rounded-lg border border-slate-300"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingActivity}
                  className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingActivity ? 'Logging...' : 'Log Activity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
