import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function DashboardPlaceholderPage({ sectionTitle }: { sectionTitle?: string }) {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Phase 6 Auth & RBAC Active
            </span>
            <h2 className="mt-3 text-xl font-bold text-slate-900">
              {sectionTitle || `Welcome, ${user?.name}`}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Authenticated as <span className="font-semibold">{user?.email}</span> with backend-enforced role{' '}
              <span className="font-semibold text-blue-900">{user?.role}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <ShieldCheck className="h-4 w-4 text-blue-900" />
            <span>HTTP-Only Cookie Session + Live isActive Guard</span>
          </div>
        </div>
      </div>
    </div>
  );
}
