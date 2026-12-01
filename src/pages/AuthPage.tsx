import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { TrackReferenceModal } from '../components/TrackReferenceModal';
import type { AppRoute } from '../components/LayoutShell';

export function AuthPage({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Research Labs');
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [adminAccessCode, setAdminAccessCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(email, password);
        onNavigate(loggedUser.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
      } else {
        const createdUser = await register({
          name,
          email,
          password,
          department,
          role,
          adminAccessCode: role === 'admin' ? adminAccessCode : undefined,
        });
        onNavigate(createdUser.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(demoEmail: string, demoPassword: string) {
    setError(null);
    setEmail(demoEmail);
    setPassword(demoPassword);
    setLoading(true);
    try {
      const loggedUser = await login(demoEmail, demoPassword);
      onNavigate(loggedUser.role === 'admin' ? 'admin-dashboard' : 'user-dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col px-6 py-8">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to GRIP AI Home
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Auth Form */}
          <div className="rounded-lg border border-slate-200 bg-white p-7 lg:col-span-7">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h1 className="font-display text-xl font-bold text-slate-950">
                  {mode === 'login' ? 'Sign in to GRIP AI' : 'Create a GRIP AI Account'}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Role-based access for Grievance Reporters and Operations Administrators.
                </p>
              </div>
              <div className="flex rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Full Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Jordan Rivera"
                        className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-dept"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Department / Unit
                      </label>
                      <input
                        id="auth-dept"
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Operations Support"
                        className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700">Account Role</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setRole('user')}
                        className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                          role === 'user'
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Standard Reporter
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole('admin')}
                        className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                          role === 'admin'
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                        Administrator
                      </button>
                    </div>
                  </div>

                  {role === 'admin' && (
                    <div>
                      <label
                        htmlFor="auth-admin-code"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Administrator Access Code
                      </label>
                      <input
                        id="auth-admin-code"
                        type="password"
                        required
                        value={adminAccessCode}
                        onChange={(e) => setAdminAccessCode(e.target.value)}
                        placeholder="Enter access code (demo: RESOLVE-ADMIN-2026)"
                        className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Work or Institutional Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@organization.org"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                {loading
                  ? 'Authenticating…'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              </button>
            </form>
          </div>

          {/* Right: Demo Accounts + Confidential Lookup */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-slate-900">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold">Demonstration Accounts</h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Explore GRIP AI immediately with realistic seeded complaints, Hindi translations,
                confidential tickets, and preventive workflows.
              </p>

              <div className="mt-5 space-y-3">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-950">
                      Operations Administrator
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">Full Analytics</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">
                    admin@resolvecore.org / AdminDemo#2026
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => quickDemoLogin('admin@resolvecore.org', 'AdminDemo#2026')}
                    className="mt-3 w-full rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
                  >
                    Sign In as Administrator
                  </button>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-950">
                      Standard Reporter (Elena Vance)
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">User Portal</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-600">
                    elena.vance@org.edu / UserDemo#2026
                  </p>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => quickDemoLogin('elena.vance@org.edu', 'UserDemo#2026')}
                    className="mt-3 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-50"
                  >
                    Sign In as Reporter
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-slate-900">
                <Lock className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold">
                  Confidential Grievance Tracking
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Check status on an anonymous report using your Reference ID and Tracking Code
                without signing in.
              </p>
              <button
                type="button"
                onClick={() => setTrackOpen(true)}
                className="mt-4 w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
              >
                Track Confidential ID (Demo: GRV-2026-0116)
              </button>
            </div>
          </div>
        </div>
      </div>

      <TrackReferenceModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </div>
  );
}
