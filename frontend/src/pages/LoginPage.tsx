import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../lib/api';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
    '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  if (user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const nextFieldErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes('@')) {
      nextFieldErrors.email = 'Please enter a valid LankaTrade email address.';
    }
    if (!password) {
      nextFieldErrors.password = 'Password is required.';
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to connect to LankaTrade CRM server.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50">
      {/* Left Brand Panel */}
      <section className="hidden lg:flex lg:col-span-5 bg-slate-900 text-white p-12 flex-col justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-900/70 text-blue-200 border border-blue-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            RBAC & Audit-Logged Platform
          </span>
          <h1 className="mt-6 text-3xl font-bold tracking-tight">
            LankaTrade Solutions
          </h1>
          <p className="mt-2 text-base text-slate-300">
            AI-Assisted CRM & Business Operations Management Platform
          </p>

          <ul className="mt-10 space-y-4 text-sm text-slate-300">
            <li className="flex items-start gap-3">
              <span className="h-2 w-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <span>
                Standardized <strong className="text-white">LKR</strong> wholesale pipeline
                across Electronics, Office Equipment, and Business Supplies.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="h-2 w-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <span>
                Transactional <strong className="text-white">QUALIFIED</strong> lead conversion
                with full <code className="text-blue-200">audit_logs</code> traceability.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="h-2 w-2 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <span>
                Deterministic local AI outreach drafting with mandatory human-in-the-loop approval.
              </span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          Simulated Portfolio Environment • Default Currency: LKR
        </p>
      </section>

      {/* Right Auth Panel */}
      <section className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
              LankaTrade CRM
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Sign in to your account
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Access is provisioned by your IT Administrator.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm"
            >
              <AlertCircle className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nalin.rep@lankatrade.lk"
                  className={`w-full h-10 pl-9 pr-3 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-blue-900 focus:ring-blue-900/20'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full h-10 pl-9 pr-10 text-sm rounded-lg border focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-blue-900 focus:ring-blue-900/20'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-6 pt-5 border-t border-slate-200">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Simulated Seed Credentials (Password: LankaTrade@2026)
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'Admin (Kasun)', email: 'kasun.admin@lankatrade.lk' },
                  { label: 'Manager (Dilani)', email: 'dilani.manager@lankatrade.lk' },
                  { label: 'Sales Rep (Nalin)', email: 'nalin.rep@lankatrade.lk' },
                  { label: 'Inactive Test', email: 'ruwan.inactive@lankatrade.lk' },
                ].map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => {
                      setEmail(demo.email);
                      setPassword('LankaTrade@2026');
                      setErrorMessage(null);
                    }}
                    className="text-left px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium truncate"
                  >
                    {demo.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
