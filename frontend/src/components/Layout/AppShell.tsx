import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Building2,
  CheckSquare,
  FileSearch,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Target,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { Role } from '../../types/auth';
import { CompanyListItem } from '../../types/company';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

interface SearchContactResult {
  id: string;
  fullName: string;
  email: string | null;
  company: { id: string; name: string };
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Leads',
    to: '/leads',
    icon: Target,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Opportunities',
    to: '/opportunities',
    icon: KanbanSquare,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Companies & Contacts',
    to: '/companies',
    icon: Building2,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Tasks & Activities',
    to: '/tasks',
    icon: CheckSquare,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Reports & Catalog',
    to: '/reports',
    icon: BarChart3,
    roles: ['ADMIN', 'SALES_MANAGER', 'SALES_REPRESENTATIVE'],
  },
  {
    label: 'Audit Logs',
    to: '/admin/audit-logs',
    icon: FileSearch,
    roles: ['ADMIN'],
  },
  {
    label: 'User Management',
    to: '/admin/users',
    icon: Users,
    roles: ['ADMIN'],
  },
];

const ROLE_BADGE_STYLES: Record<Role, string> = {
  ADMIN: 'bg-blue-900 text-white border-blue-800',
  SALES_MANAGER: 'bg-blue-50 text-blue-700 border-blue-200',
  SALES_REPRESENTATIVE: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Global search state
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [companyHits, setCompanyHits] = useState<CompanyListItem[]>([]);
  const [contactHits, setContactHits] = useState<SearchContactResult[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setCompanyHits([]);
      setContactHits([]);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const [compRes, contRes] = await Promise.all([
          apiRequest<{ items: CompanyListItem[] }>(
            `/companies?search=${encodeURIComponent(trimmed)}&limit=5`
          ),
          apiRequest<SearchContactResult[]>(
            `/contacts?search=${encodeURIComponent(trimmed)}&limit=5`
          ),
        ]);
        setCompanyHits(compRes.data.items);
        setContactHits(contRes.data);
        setSearchOpen(true);
      } catch {
        setCompanyHits([]);
        setContactHits([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    setSearchOpen(false);
    if (trimmed) {
      navigate(`/companies?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 w-60">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
        <div>
          <p className="text-sm font-bold tracking-tight text-white">
            LankaTrade Solutions
          </p>
          <p className="text-[11px] font-medium text-slate-400">
            LKR Wholesale CRM
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-900 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-full bg-blue-900 flex items-center justify-center text-xs font-bold text-white">
            {user.name
              .split(' ')
              .map((part) => part[0])
              .slice(0, 2)
              .join('')}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 truncate">{title}</h1>
          </div>

          {/* Global Search */}
          <div ref={searchContainerRef} className="hidden md:block flex-1 max-w-md relative">
            <form onSubmit={handleSearchSubmit}>
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={searchTerm}
                onFocus={() => {
                  if (searchTerm.trim().length >= 2) setSearchOpen(true);
                }}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Global search: companies, contacts, BR no..."
                className="w-full h-9 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </form>

            {searchOpen && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                {searching ? (
                  <p className="p-3 text-xs text-slate-500">Searching CRM records...</p>
                ) : companyHits.length === 0 && contactHits.length === 0 ? (
                  <p className="p-3 text-xs text-slate-500">
                    No matching companies or contacts found.
                  </p>
                ) : (
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {companyHits.length > 0 && (
                      <div className="p-2">
                        <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Companies
                        </p>
                        {companyHits.map((comp) => (
                          <button
                            key={comp.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/companies/${comp.id}`);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-slate-50"
                          >
                            <Building2 className="h-4 w-4 text-blue-900 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {comp.name}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {comp.industry} {comp.city ? `• ${comp.city}` : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {contactHits.length > 0 && (
                      <div className="p-2">
                        <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Contacts
                        </p>
                        {contactHits.map((ct) => (
                          <button
                            key={ct.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate(`/companies/${ct.company.id}`);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg hover:bg-slate-50"
                          >
                            <UserIcon className="h-4 w-4 text-emerald-700 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {ct.fullName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {ct.company.name} {ct.email ? `• ${ct.email}` : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              LKR
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${ROLE_BADGE_STYLES[user.role]}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {user.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
