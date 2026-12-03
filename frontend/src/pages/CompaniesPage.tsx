import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  PowerOff,
  Search,
  X,
} from 'lucide-react';
import { ConfirmDeactivateModal } from '../components/ConfirmDeactivateModal';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatLkr } from '../lib/formatters';
import { AuthUser } from '../types/auth';
import { CompanyListItem } from '../types/company';

interface CompanyFormState {
  name: string;
  industry: string;
  registrationNo: string;
  phone: string;
  city: string;
  address: string;
  ownerId: string;
}

const EMPTY_FORM: CompanyFormState = {
  name: '',
  industry: '',
  registrationNo: '',
  phone: '',
  city: '',
  address: '',
  ownerId: '',
};

export function CompaniesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canGovern = user?.role === 'ADMIN' || user?.role === 'SALES_MANAGER';

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [industry, setIndustry] = useState('');
  const [statusFilter, setStatusFilter] = useState<'true' | 'false' | 'all'>('true');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [companies, setCompanies] = useState<CompanyListItem[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [owners, setOwners] = useState<AuthUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<CompanyListItem | null>(null);
  const [form, setForm] = useState<CompanyFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Deactivate modal state
  const [deactivateTarget, setDeactivateTarget] = useState<CompanyListItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  useEffect(() => {
    const paramSearch = searchParams.get('search') ?? '';
    setSearch(paramSearch);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    if (!canGovern) return;
    apiRequest<AuthUser[]>('/users?isActive=true')
      .then((res) => setOwners(res.data))
      .catch(() => setOwners([]));
  }, [canGovern]);

  const fetchCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        isActive: canGovern ? statusFilter : 'true',
      });
      if (search.trim()) params.set('search', search.trim());
      if (industry) params.set('industry', industry);

      const res = await apiRequest<{
        items: CompanyListItem[];
        industries: string[];
      }>(`/companies?${params.toString()}`);

      setCompanies(res.data.items);
      setIndustries(res.data.industries);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to load companies directory.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, industry, statusFilter, canGovern]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCompanies();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchCompanies]);

  const openCreateModal = () => {
    setEditingCompany(null);
    setForm({
      ...EMPTY_FORM,
      ownerId: user?.id ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (company: CompanyListItem) => {
    setEditingCompany(company);
    setForm({
      name: company.name,
      industry: company.industry,
      registrationNo: company.registrationNo ?? '',
      phone: company.phone,
      city: company.city ?? '',
      address: company.address ?? '',
      ownerId: company.ownerId,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSaveCompany = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.name.trim().length < 2 || form.industry.trim().length < 2 || form.phone.trim().length < 6) {
      setFormError('Company name, industry, and valid phone number are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        industry: form.industry.trim(),
        registrationNo: form.registrationNo.trim() || null,
        phone: form.phone.trim(),
        city: form.city.trim() || null,
        address: form.address.trim() || null,
        ...(canGovern && form.ownerId ? { ownerId: form.ownerId } : {}),
      };

      if (editingCompany) {
        await apiRequest(`/companies/${editingCompany.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/companies', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setModalOpen(false);
      await fetchCompanies();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Unable to save company record.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await apiRequest(`/companies/${deactivateTarget.id}/deactivate`, {
        method: 'PATCH',
      });
      setDeactivateTarget(null);
      await fetchCompanies();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to deactivate company.'
      );
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 lg:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              B2B Wholesale Companies Directory
            </h2>
            <p className="text-xs text-slate-500">
              {canGovern
                ? 'Viewing all Sri Lankan wholesale accounts (Managers & Admins)'
                : 'Viewing active wholesale accounts assigned to you'}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>New Company</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                const val = e.target.value;
                setSearch(val);
                setPage(1);
                if (!val && searchParams.has('search')) {
                  setSearchParams({});
                }
              }}
              placeholder="Search company, BR no., city, or contact..."
              className="w-full h-10 pl-9 pr-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={industry}
              onChange={(e) => {
                setIndustry(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            >
              <option value="">All Industries</option>
              {industries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>
          </div>

          {canGovern && (
            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'true' | 'false' | 'all');
                  setPage(1);
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              >
                <option value="true">Active Only</option>
                <option value="false">Inactive Only</option>
                <option value="all">All Statuses</option>
              </select>
            </div>
          )}

          <div className={canGovern ? 'md:col-span-2' : 'md:col-span-4 flex justify-end'}>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            >
              <option value={5}>5 / page</option>
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchCompanies()}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Directory Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : companies.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <Building2 className="h-10 w-10 text-slate-400 mx-auto" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No companies match your filters
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search filter or register a new Sri Lankan B2B wholesale account.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>Add Company</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Industry & City</th>
                  <th className="py-3 px-4">Primary Contact</th>
                  <th className="py-3 px-4 text-right">Won Revenue (LKR)</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {companies.map((company) => (
                  <tr key={company.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <Link
                        to={`/companies/${company.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-900"
                      >
                        {company.name}
                      </Link>
                      <p className="text-xs text-slate-500 font-mono">
                        {company.registrationNo || 'No BR Ref'} • {company.phone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-800 font-medium">{company.industry}</p>
                      <p className="text-xs text-slate-500">{company.city || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      {company.primaryContact ? (
                        <div>
                          <p className="text-slate-800 font-medium">
                            {company.primaryContact.fullName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {company.primaryContact.phone} ({company.contactsCount} total)
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No contacts</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <p className="font-semibold tabular-nums text-slate-900">
                        {formatLkr(company.wonRevenueLkr)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {company.activeOpportunitiesCount} open deals
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{company.owner.name}</td>
                    <td className="py-3.5 px-4">
                      {company.isActive ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/companies/${company.id}`}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-900"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(company)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-blue-900"
                          title="Edit Company"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        {canGovern && company.isActive && (
                          <button
                            type="button"
                            onClick={() => setDeactivateTarget(company)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Deactivate (Soft-Delete)"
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
        )}

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            Showing page <strong className="text-slate-900">{meta.page}</strong> of{' '}
            <strong className="text-slate-900">{meta.totalPages}</strong> ({meta.total}{' '}
            records)
          </span>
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

      {/* Create / Edit Company Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingCompany ? 'Edit Wholesale Company' : 'Add Wholesale Company'}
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

            <form onSubmit={handleSaveCompany} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Colombo Office Systems (Pvt) Ltd"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Industry *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value })}
                    placeholder="Electronics Wholesale"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Business Registration No.
                  </label>
                  <input
                    type="text"
                    value={form.registrationNo}
                    onChange={(e) =>
                      setForm({ ...form, registrationNo: e.target.value })
                    }
                    placeholder="PV-00214501"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+94 11 245 8810"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Colombo / Kandy / Galle"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="42 Galle Road, Colombo 03"
                  className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              {canGovern && owners.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Assigned Account Owner
                  </label>
                  <select
                    value={form.ownerId}
                    onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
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
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {saving ? 'Saving...' : editingCompany ? 'Save Changes' : 'Create Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeactivateModal
        isOpen={Boolean(deactivateTarget)}
        title="Deactivate Wholesale Company"
        recordName={deactivateTarget?.name ?? ''}
        submitting={deactivating}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={() => void handleConfirmDeactivate()}
      />
    </div>
  );
}
