import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiClientError, apiRequest } from '../lib/api';
import { formatDateTime } from '../lib/formatters';
import { AuthUser, Role } from '../types/auth';

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_REPRESENTATIVE: 'Sales Representative',
};

const ROLE_BADGE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-purple-50 text-purple-800 border-purple-200',
  SALES_MANAGER: 'bg-blue-50 text-blue-800 border-blue-200',
  SALES_REPRESENTATIVE: 'bg-slate-100 text-slate-700 border-slate-200',
};

interface UserFormState {
  name: string;
  email: string;
  role: Role;
  password: string;
}

const INITIAL_FORM: UserFormState = {
  name: '',
  email: '',
  role: 'SALES_REPRESENTATIVE',
  password: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [form, setForm] = useState<UserFormState>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter !== 'ALL') params.set('isActive', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const query = params.toString();
      const res = await apiRequest<AuthUser[]>(`/users${query ? `?${query}` : ''}`);
      setUsers(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load CRM user accounts.'
      );
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  function openCreateModal() {
    setModalMode('create');
    setEditingUser(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  }

  function openEditModal(target: AuthUser) {
    setModalMode('edit');
    setEditingUser(target);
    setForm({
      name: target.name,
      email: target.email,
      role: target.role,
      password: '',
    });
    setFormError(null);
  }

  function closeModal() {
    setModalMode(null);
    setEditingUser(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim().toLowerCase();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setFormError('Full name must be between 2 and 120 characters.');
      return;
    }

    if (modalMode === 'create') {
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        setFormError('Please enter a valid corporate email address.');
        return;
      }
      if (form.password.length < 8 || form.password.length > 100) {
        setFormError('Password must be at least 8 characters long.');
        return;
      }
    } else if (form.password && (form.password.length < 8 || form.password.length > 100)) {
      setFormError('Replacement password must be between 8 and 100 characters.');
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (modalMode === 'create') {
        await apiRequest<AuthUser>('/users', {
          method: 'POST',
          body: JSON.stringify({
            name: trimmedName,
            email: trimmedEmail,
            role: form.role,
            password: form.password,
          }),
        });
        setFeedback(`Created user account for ${trimmedName}.`);
      } else if (editingUser) {
        const payload: Record<string, string> = {
          name: trimmedName,
          role: form.role,
        };
        if (form.password) {
          payload.password = form.password;
        }
        await apiRequest<AuthUser>(`/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setFeedback(`Updated user profile for ${trimmedName}.`);
      }
      closeModal();
      await fetchUsers();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Unable to save user account.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(target: AuthUser) {
    setError(null);
    setFeedback(null);
    try {
      await apiRequest<AuthUser>(`/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      setFeedback(
        `${target.name} has been ${target.isActive ? 'deactivated' : 'reactivated'}.`
      );
      await fetchUsers();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update account active status.'
      );
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-0.5">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Only Governance
          </div>
          <h2 className="mt-2 text-lg font-semibold text-slate-900">
            CRM User Accounts & Role Assignments
          </h2>
          <p className="text-sm text-slate-500">
            Create team accounts, assign RBAC roles, reset passwords, or deactivate access.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          New User Account
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-900 focus:outline-none"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="SALES_MANAGER">Sales Manager</option>
          <option value="SALES_REPRESENTATIVE">Sales Representative</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'true' | 'false')}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-900 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading CRM users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No matching user accounts found.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {u.name}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${ROLE_BADGE_STYLES[u.role]}`}
                        >
                          {ROLE_LABELS[u.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateTime(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isSelf && u.isActive}
                            onClick={() => handleToggleStatus(u)}
                            title={
                              isSelf && u.isActive
                                ? 'You cannot deactivate your own active admin session.'
                                : undefined
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.isActive
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {u.isActive ? (
                              <>
                                <UserX className="h-3.5 w-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" />
                                Activate
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {modalMode === 'create' ? 'Create CRM User' : 'Edit User Account'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                  placeholder="e.g. Nalin Perera"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  disabled={modalMode === 'edit'}
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  placeholder="name@lankatrade.lk"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  RBAC Role *
                </label>
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, role: e.target.value as Role }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-900 focus:outline-none"
                >
                  <option value="SALES_REPRESENTATIVE">Sales Representative</option>
                  <option value="SALES_MANAGER">Sales Manager</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {modalMode === 'create'
                    ? 'Initial Password (min 8 chars) *'
                    : 'New Password (leave blank to keep current)'}
                </label>
                <input
                  type="password"
                  required={modalMode === 'create'}
                  minLength={modalMode === 'create' ? 8 : undefined}
                  maxLength={100}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'create'
                      ? 'Create User'
                      : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
