import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  PowerOff,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmDeactivateModal } from '../components/ConfirmDeactivateModal';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatDate, formatDateTime, formatLkr } from '../lib/formatters';
import { CompanyDetail, ContactItem } from '../types/company';

interface InlineContactForm {
  fullName: string;
  jobTitle: string;
  email: string;
  phone: string;
  isPrimary: boolean;
}

const EMPTY_CONTACT: InlineContactForm = {
  fullName: '',
  jobTitle: '',
  email: '',
  phone: '',
  isPrimary: false,
};

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const canGovern = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [company, setCompany] = useState<CompanyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs inside main panel
  const [activeTab, setActiveTab] = useState<'contacts' | 'opportunities' | 'tasks'>('contacts');

  // Inline Add / Edit Contact state
  const [addingContact, setAddingContact] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState<InlineContactForm>(EMPTY_CONTACT);
  const [contactError, setContactError] = useState<string | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  // Soft-delete modal state
  const [deactivateContactTarget, setDeactivateContactTarget] = useState<ContactItem | null>(null);
  const [deactivatingContact, setDeactivatingContact] = useState(false);

  const loadCompany = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<CompanyDetail>(`/companies/${id}`);
      setCompany(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load company details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadCompany();
  }, [loadCompany]);

  const startAddContact = () => {
    setEditingContactId(null);
    setContactForm(EMPTY_CONTACT);
    setContactError(null);
    setAddingContact(true);
  };

  const startEditContact = (ct: ContactItem) => {
    setAddingContact(false);
    setEditingContactId(ct.id);
    setContactForm({
      fullName: ct.fullName,
      jobTitle: ct.jobTitle ?? '',
      email: ct.email ?? '',
      phone: ct.phone,
      isPrimary: ct.isPrimary,
    });
    setContactError(null);
  };

  const cancelInlineContact = () => {
    setAddingContact(false);
    setEditingContactId(null);
    setContactForm(EMPTY_CONTACT);
    setContactError(null);
  };

  const handleSaveInlineContact = async (e: FormEvent) => {
    e.preventDefault();
    if (!company) return;
    setContactError(null);

    if (contactForm.fullName.trim().length < 2 || contactForm.phone.trim().length < 6) {
      setContactError('Contact full name and valid phone number are required.');
      return;
    }

    setSavingContact(true);
    try {
      const payload = {
        fullName: contactForm.fullName.trim(),
        jobTitle: contactForm.jobTitle.trim() || null,
        email: contactForm.email.trim() || null,
        phone: contactForm.phone.trim(),
        isPrimary: contactForm.isPrimary,
      };

      if (editingContactId) {
        await apiRequest(`/contacts/${editingContactId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/contacts', {
          method: 'POST',
          body: JSON.stringify({
            companyId: company.id,
            ...payload,
          }),
        });
      }

      cancelInlineContact();
      await loadCompany();
    } catch (err) {
      setContactError(
        err instanceof ApiClientError ? err.message : 'Failed to save contact.'
      );
    } finally {
      setSavingContact(false);
    }
  };

  const handleConfirmDeactivateContact = async () => {
    if (!deactivateContactTarget) return;
    setDeactivatingContact(true);
    try {
      await apiRequest(`/contacts/${deactivateContactTarget.id}/deactivate`, {
        method: 'PATCH',
      });
      setDeactivateContactTarget(null);
      await loadCompany();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to deactivate contact.'
      );
      setDeactivateContactTarget(null);
    } finally {
      setDeactivatingContact(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="xl:col-span-4 h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="bg-white border border-rose-200 rounded-xl p-8 text-center max-w-lg mx-auto">
        <AlertCircle className="h-10 w-10 text-rose-600 mx-auto" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          {error || 'Company not found'}
        </h2>
        <Link
          to="/companies"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 text-white text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Companies</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Profile Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to="/companies"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:underline mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Companies Directory</span>
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold text-slate-900">{company.name}</h2>
              {company.isActive ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Active
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                  Inactive (Soft-Deleted)
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                {company.industry} • BR: {company.registrationNo || 'N/A'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {company.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {[company.address, company.city].filter(Boolean).join(', ') || 'Sri Lanka'}
              </span>
              <span>
                Owner: <strong className="text-slate-800">{company.owner.name}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-slate-200">
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Won Revenue
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {formatLkr(company.metrics.wonRevenueLkr)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Open Pipeline
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-blue-900">
              {formatLkr(company.metrics.openPipelineLkr)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Contacts
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
              {company.metrics.activeContactsCount}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Open Tasks
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
              {company.metrics.openTasksCount}
            </p>
          </div>
        </div>
      </div>

      {/* 8 + 4 Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Main Panel */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 pt-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              {(
                [
                  { id: 'contacts', label: `Contacts (${company.contacts.length})` },
                  { id: 'opportunities', label: `Opportunities (${company.opportunities.length})` },
                  { id: 'tasks', label: `Tasks (${company.tasks.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`pb-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-900 text-blue-900'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'contacts' && company.isActive && !addingContact && (
              <button
                type="button"
                onClick={startAddContact}
                className="mb-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Contact</span>
              </button>
            )}
          </div>

          <div className="p-5">
            {activeTab === 'contacts' && (
              <div className="space-y-4">
                {/* Inline Add / Edit Contact Form */}
                {(addingContact || editingContactId) && (
                  <form
                    onSubmit={handleSaveInlineContact}
                    className="p-4 rounded-xl bg-slate-50 border border-blue-200 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-slate-900">
                        {editingContactId ? 'Edit Contact' : 'Add New Contact'}
                      </h4>
                      <button
                        type="button"
                        onClick={cancelInlineContact}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {contactError && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                        {contactError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={contactForm.fullName}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, fullName: e.target.value })
                        }
                        placeholder="Full Name *"
                        className="h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                      />
                      <input
                        type="text"
                        value={contactForm.jobTitle}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, jobTitle: e.target.value })
                        }
                        placeholder="Job Title (e.g. Procurement Manager)"
                        className="h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                      />
                      <input
                        type="email"
                        value={contactForm.email}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, email: e.target.value })
                        }
                        placeholder="Email (duplicate checked per company)"
                        className="h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                      />
                      <input
                        type="text"
                        required
                        value={contactForm.phone}
                        onChange={(e) =>
                          setContactForm({ ...contactForm, phone: e.target.value })
                        }
                        placeholder="Phone * (+94 77 ...)"
                        className="h-9 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-900"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contactForm.isPrimary}
                          onChange={(e) =>
                            setContactForm({ ...contactForm, isPrimary: e.target.checked })
                          }
                          className="rounded border-slate-300 text-blue-900"
                        />
                        <span>Set as Primary Decision Maker</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={cancelInlineContact}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingContact}
                          className="px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold"
                        >
                          {savingContact
                            ? 'Saving...'
                            : editingContactId
                              ? 'Update Contact'
                              : 'Save Contact'}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {company.contacts.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    No contacts linked yet. Click &ldquo;Add Contact&rdquo; above.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {company.contacts.map((ct) => (
                      <div
                        key={ct.id}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-slate-900">{ct.fullName}</p>
                            {ct.isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                <Star className="h-3 w-3" />
                                Primary
                              </span>
                            )}
                            {!ct.isActive && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                Inactive
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {ct.jobTitle || 'Contact'} • {ct.phone}
                            {ct.email ? ` • ${ct.email}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditContact(ct)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-900"
                            title="Edit Contact"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {canGovern && ct.isActive && (
                            <button
                              type="button"
                              onClick={() => setDeactivateContactTarget(ct)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Deactivate Contact"
                            >
                              <PowerOff className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'opportunities' && (
              <div className="divide-y divide-slate-200">
                {company.opportunities.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    No opportunities linked to this company yet.
                  </p>
                ) : (
                  company.opportunities.map((opp) => (
                    <div
                      key={opp.id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{opp.title}</p>
                        <p className="text-xs text-slate-500">
                          Owner: {opp.owner.name}
                          {opp.product ? ` • ${opp.product.name}` : ''}
                          {opp.lostReason ? ` • Lost Reason: ${opp.lostReason}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums text-slate-900">
                          {formatLkr(opp.dealValue ?? opp.estimatedValue)}
                        </p>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          {opp.stage}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="divide-y divide-slate-200">
                {company.tasks.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6 text-center">
                    No tasks linked to this company yet.
                  </p>
                ) : (
                  company.tasks.map((task) => {
                    const isOverdue =
                      (task.status === 'TODO' ||
                        task.status === 'PENDING' ||
                        task.status === 'IN_PROGRESS') &&
                      new Date(task.dueDate).getTime() < Date.now();
                    return (
                      <div
                        key={task.id}
                        className={`py-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isOverdue ? 'pl-3 border-l-4 border-l-rose-500' : ''
                        }`}
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{task.title}</p>
                          <p className="text-xs text-slate-500">
                            Assigned: {task.assignedTo.name} • Due: {formatDate(task.dueDate)}
                            {task.completedAt
                              ? ` • Completed: ${formatDateTime(task.completedAt)}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            task.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isOverdue
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                          }`}
                        >
                          {isOverdue ? 'OVERDUE' : task.status}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Unified Chronological Activity Timeline */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              Activity Timeline
            </h3>
            <span className="text-xs font-medium text-slate-500">
              {company.history.length} events
            </span>
          </div>

          {company.history.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No historical activity logged yet.
            </p>
          ) : (
            <ol className="mt-4 space-y-4 max-h-[600px] overflow-y-auto pr-1">
              {company.history.map((evt) => (
                <li key={evt.id} className="relative pl-6 pb-3 border-l border-slate-200 last:border-l-0">
                  <span className="absolute -left-2.5 top-0.5 h-5 w-5 rounded-full bg-white border border-slate-300 flex items-center justify-center text-blue-900">
                    {evt.kind === 'OPPORTUNITY' ? (
                      <Briefcase className="h-3 w-3" />
                    ) : evt.kind === 'TASK' ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-700" />
                    ) : evt.kind === 'ACTIVITY' ? (
                      <Mail className="h-3 w-3" />
                    ) : evt.kind === 'LEAD' ? (
                      <Plus className="h-3 w-3 text-emerald-700" />
                    ) : (
                      <Clock className="h-3 w-3 text-slate-500" />
                    )}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {evt.kind} • {evt.badge}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(evt.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{evt.title}</p>
                  <p className="text-xs text-slate-600">{evt.subtitle}</p>
                  {evt.amountLkr !== undefined && evt.amountLkr !== null && (
                    <p className="mt-0.5 text-xs font-semibold tabular-nums text-blue-900">
                      {formatLkr(evt.amountLkr)}
                    </p>
                  )}
                  {evt.actorName && (
                    <p className="mt-0.5 text-[11px] text-slate-400">By {evt.actorName}</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      <ConfirmDeactivateModal
        isOpen={Boolean(deactivateContactTarget)}
        title="Deactivate Contact"
        recordName={deactivateContactTarget?.fullName ?? ''}
        submitting={deactivatingContact}
        onCancel={() => setDeactivateContactTarget(null)}
        onConfirm={() => void handleConfirmDeactivateContact()}
      />
    </div>
  );
}
