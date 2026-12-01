import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  CheckCheck,
  FilePlus2,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  ListFilter,
  LogOut,
  Menu,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppNotification } from '../types';

const AiAssistantDrawer = lazy(() =>
  import('./AiAssistantDrawer').then((m) => ({ default: m.AiAssistantDrawer }))
);

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'user-dashboard'
  | 'submit'
  | 'admin-dashboard'
  | 'complaints'
  | 'root-causes'
  | 'prevention'
  | 'reports';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const USER_NAV: NavItem[] = [
  { id: 'user-dashboard', label: 'My Grievances', icon: LayoutDashboard },
  { id: 'submit', label: 'Register Complaint', icon: FilePlus2 },
];

const ADMIN_NAV: NavItem[] = [
  { id: 'admin-dashboard', label: 'Analytics Overview', icon: BarChart3 },
  { id: 'complaints', label: 'Complaint Management', icon: ListFilter },
  { id: 'root-causes', label: 'Root Cause Map', icon: GitBranch },
  { id: 'prevention', label: 'Prevention Tracker', icon: ShieldAlert },
  { id: 'reports', label: 'AI Reports', icon: FileSpreadsheet },
  { id: 'submit', label: 'Register Complaint', icon: FilePlus2 },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'Home',
  auth: 'Sign In',
  'user-dashboard': 'User Grievance Portal',
  submit: 'Smart Complaint Registration',
  'admin-dashboard': 'GRIP AI Analytics Dashboard',
  complaints: 'Complaint Management Ledger',
  'root-causes': 'Root Cause Intelligence & Relationship Map',
  prevention: 'Preventive Action Tracker',
  reports: 'AI Report Generator & Audit Logs',
};

export function LayoutShell({
  currentRoute,
  onNavigate,
  children,
}: {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}) {
  const { user, logout, authFetch } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const isAdmin = user?.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : USER_NAV;

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      try {
        const res = await authFetch('/api/notifications');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        }
      } catch {
        // Ignore transient polling error
      }
    }
    if (user) {
      loadNotifications();
      const timer = setInterval(loadNotifications, 20000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }
    return undefined;
  }, [user, authFetch, currentRoute]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMobileMenuOpen(false);
      }
    }
    if (notifOpen || mobileMenuOpen) {
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
    return undefined;
  }, [notifOpen, mobileMenuOpen]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function markAllRead() {
    await authFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function markOneRead(id: string) {
    await authFetch(`/api/notifications/${id}/read`, { method: 'POST' });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-slate-950 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-800 lg:bg-slate-950 lg:text-slate-100">
        <div className="flex h-16 items-center border-b border-slate-800/80 px-6">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            GRIP AI
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Workspace Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-white">{user?.name}</p>
            <p className="truncate text-xs text-slate-400">
              {user?.role === 'admin' ? 'Operations Administrator' : 'Registered Reporter'} ·{' '}
              {user?.department || 'General'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              onNavigate('landing');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile workspace navigation"
        >
          <div
            className="fixed inset-0 bg-slate-950/50"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-64 max-w-[80vw] flex-col bg-slate-950 text-slate-100">
            <div className="flex h-14 items-center justify-between border-b border-slate-800 px-4">
              <span className="font-display text-base font-bold text-white">GRIP AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1.5 text-slate-300 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Mobile Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-slate-800 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              <button
                type="button"
                onClick={() => {
                  logout();
                  onNavigate('landing');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs text-slate-500">
                GRIP AI / {isAdmin ? 'Intelligence Console' : 'Reporter Portal'}
              </p>
              <h1 className="truncate font-display text-sm font-semibold text-slate-900 lg:text-base">
                {ROUTE_TITLES[currentRoute]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-expanded={notifOpen}
                aria-haspopup="true"
                className="relative inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">Notifications</span>
                {unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-red-700 tabular-nums">
                    ({unreadCount})
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-lg border border-slate-200 bg-white shadow-lg z-40">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                    <span className="text-xs font-semibold text-slate-900">
                      Smart Notification Center
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-500">
                        No notifications at this time.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markOneRead(n.id)}
                          className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                            n.read ? 'opacity-70' : 'bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                n.severity === 'critical'
                                  ? 'text-red-700'
                                  : n.severity === 'warning'
                                  ? 'text-orange-700'
                                  : n.severity === 'resolved'
                                  ? 'text-emerald-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="text-[11px] font-medium text-slate-500">New</span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Bot className="h-4 w-4" aria-hidden="true" />
                GRIP Assistant
              </button>
            )}
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 lg:p-8 focus:outline-none">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      {isAdmin && assistantOpen && (
        <Suspense fallback={null}>
          <AiAssistantDrawer
            open={assistantOpen}
            onClose={() => setAssistantOpen(false)}
            onNavigate={(route) => onNavigate(route as AppRoute)}
          />
        </Suspense>
      )}
    </div>
  );
}
