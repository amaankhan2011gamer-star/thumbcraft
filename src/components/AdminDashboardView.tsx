import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Inbox,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  AdminOverview,
  AdminUserRecord,
  AuthUser,
  BackendHealth,
  ContactMessageRecord,
  UsageBucket,
  UserRole,
  UserStatus,
} from '../types';
import {
  formatRelativeDate,
  formatShortDate,
  getPeakBucketTotal,
  isAllowedBackendUrl,
  normalizeBackendUrl,
} from '../utils/analytics';
import {
  ApiError,
  deleteAdminUser,
  fetchAdminMessages,
  fetchAdminOverview,
  fetchAdminUsers,
  fetchBackendHealth,
  loginRequest,
  setupInitialAdminRequest,
  updateAdminUser,
} from '../utils/backendClient';

interface AdminDashboardViewProps {
  backendUrl: string;
  onSaveBackendUrl: (url: string) => void;
  sessionToken: string | null;
  currentUser: AuthUser | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onNavigate: (view: 'create' | 'projects' | 'login' | 'privacy') => void;
}

type Timeframe = 'daily' | 'weekly' | 'monthly';
type AdminSection = 'overview' | 'users' | 'messages';

function UsageBarChart({ buckets }: { buckets: UsageBucket[] }) {
  const peak = getPeakBucketTotal(buckets);
  const totalInPeriod = buckets.reduce((acc, b) => acc + b.total, 0);

  if (totalInPeriod === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] px-6 text-center">
        <BarChart3 className="mb-2 h-5 w-5 text-[#6D6F91]" />
        <p className="text-sm font-medium text-[#D6D7E8]">No generation activity in this window</p>
        <p className="mt-1 text-xs text-[#8D8FA8]">
          Usage bars update automatically as signed-in users generate or export thumbnails.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <div
          className="grid min-w-[520px] items-end gap-2 pt-4"
          style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        >
          {buckets.map((bucket, idx) => {
            const successHeight = Math.round((bucket.success / peak) * 140);
            const failedHeight = Math.round((bucket.failed / peak) * 140);
            const showLabel =
              buckets.length <= 8 || (buckets.length - 1 - idx) % 2 === 0;
            return (
              <div
                key={bucket.key}
                className="group flex flex-col items-center gap-2"
                title={`${bucket.label}: ${bucket.success} succeeded, ${bucket.failed} failed`}
              >
                <span className="text-[11px] font-medium tabular-nums text-[#8D8FA8] opacity-80 group-hover:text-[#F4F4FA]">
                  {bucket.total > 0 ? bucket.total : ''}
                </span>
                <div className="flex h-[144px] w-full max-w-[34px] flex-col justify-end rounded-t-md bg-[#161624]">
                  {failedHeight > 0 && (
                    <div
                      className="w-full rounded-t-sm bg-[#F43F5E]"
                      style={{ height: `${Math.max(4, failedHeight)}px` }}
                    />
                  )}
                  {successHeight > 0 && (
                    <div
                      className={`w-full bg-gradient-to-t from-[#4F46E5] to-[#7C3AED] ${
                        failedHeight > 0 ? '' : 'rounded-t-sm'
                      }`}
                      style={{ height: `${Math.max(4, successHeight)}px` }}
                    />
                  )}
                </div>
                <span className="h-4 whitespace-nowrap text-[11px] tabular-nums text-[#8D8FA8]">
                  {showLabel ? bucket.label : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-[#222236] pt-3 text-xs text-[#A5A6C0]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#7C3AED]" />
          Succeeded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#F43F5E]" />
          Failed
        </span>
        <span className="ml-auto tabular-nums text-[#8D8FA8]">
          {totalInPeriod.toLocaleString()} total events
        </span>
      </div>
    </div>
  );
}

function OutcomeRing({
  success,
  failed,
  successRate,
}: {
  success: number;
  failed: number;
  successRate: number;
}) {
  const total = success + failed;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const successDash = total > 0 ? (success / total) * circumference : 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        <svg viewBox="0 0 132 132" className="h-36 w-36 -rotate-90">
          <circle
            cx="66"
            cy="66"
            r={radius}
            fill="none"
            stroke={total > 0 ? '#F43F5E' : '#242438'}
            strokeWidth="12"
          />
          {total > 0 && (
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="#6366F1"
              strokeWidth="12"
              strokeDasharray={`${successDash} ${circumference}`}
              strokeLinecap="butt"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums text-[#F4F4FA]">
            {total > 0 ? `${successRate}%` : '—'}
          </span>
          <span className="text-[11px] text-[#8D8FA8]">Success</span>
        </div>
      </div>

      <div className="w-full space-y-3">
        <div className="flex items-center justify-between border-b border-[#222236] pb-2">
          <span className="inline-flex items-center gap-2 text-sm text-[#D6D7E8]">
            <CheckCircle2 className="h-4 w-4 text-[#818CF8]" />
            Succeeded
          </span>
          <span className="text-sm font-semibold tabular-nums text-[#F4F4FA]">
            {success.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between border-b border-[#222236] pb-2">
          <span className="inline-flex items-center gap-2 text-sm text-[#D6D7E8]">
            <XCircle className="h-4 w-4 text-[#FB7185]" />
            Failed
          </span>
          <span className="text-sm font-semibold tabular-nums text-[#F4F4FA]">
            {failed.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-sm text-[#A5A6C0]">Total recorded</span>
          <span className="text-sm font-semibold tabular-nums text-[#F4F4FA]">
            {total.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AdminDashboardView({
  backendUrl,
  onSaveBackendUrl,
  sessionToken,
  currentUser,
  onAuthSuccess,
  onLogout,
  onNavigate,
}: AdminDashboardViewProps) {
  const [urlDraft, setUrlDraft] = useState(backendUrl);
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthError, setHealthError] = useState('');

  // Login / First-run setup forms
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin dashboard state (loaded strictly from server)
  const [section, setSection] = useState<AdminSection>('overview');
  const [timeframe, setTimeframe] = useState<Timeframe>('daily');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // User filter & mutation state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setUrlDraft(backendUrl);
  }, [backendUrl]);

  const checkBackend = useCallback(async (targetUrl: string) => {
    const cleaned = normalizeBackendUrl(targetUrl);
    if (!cleaned) {
      setHealth(null);
      setHealthError('');
      return;
    }
    if (!isAllowedBackendUrl(cleaned)) {
      setHealth(null);
      setHealthError('Backend URL must use HTTPS (or http://localhost for local testing).');
      return;
    }
    setCheckingHealth(true);
    setHealthError('');
    try {
      const result = await fetchBackendHealth(cleaned);
      setHealth(result);
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error
          ? err.message
          : 'Could not reach the backend server. Check the URL and CORS_ORIGIN setting.'
      );
    } finally {
      setCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    void checkBackend(backendUrl);
  }, [backendUrl, checkBackend]);

  const loadAdminData = useCallback(async () => {
    if (!backendUrl || !sessionToken || currentUser?.role !== 'admin') return;
    setLoadingData(true);
    setDataError('');
    try {
      const [ov, usr, msg] = await Promise.all([
        fetchAdminOverview(backendUrl, sessionToken),
        fetchAdminUsers(backendUrl, sessionToken, {
          q: searchQuery,
          role: roleFilter,
          status: statusFilter,
        }),
        fetchAdminMessages(backendUrl, sessionToken),
      ]);
      setOverview(ov);
      setUsers(usr.users);
      setMessages(msg.messages);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setOverview(null);
        setUsers([]);
        setMessages([]);
        setDataError(err.message);
        if (err.status === 401) {
          onLogout();
        }
      } else {
        setDataError(err instanceof Error ? err.message : 'Unable to load admin metrics.');
      }
    } finally {
      setLoadingData(false);
    }
  }, [backendUrl, sessionToken, currentUser?.role, searchQuery, roleFilter, statusFilter, onLogout]);

  useEffect(() => {
    if (currentUser?.role === 'admin' && sessionToken && backendUrl) {
      void loadAdminData();
    } else {
      setOverview(null);
      setUsers([]);
      setMessages([]);
    }
  }, [currentUser?.role, sessionToken, backendUrl, loadAdminData]);

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBackendUrl(urlDraft);
    if (!cleaned) {
      onSaveBackendUrl('');
      setHealth(null);
      setHealthError('');
      return;
    }
    if (!isAllowedBackendUrl(cleaned)) {
      setHealthError('Enter an HTTPS URL (or http://localhost:<port> for local development).');
      return;
    }
    onSaveBackendUrl(cleaned);
    await checkBackend(cleaned);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = health?.setupRequired
        ? await setupInitialAdminRequest(backendUrl, authName, authEmail, authPassword)
        : await loginRequest(backendUrl, authEmail, authPassword);
      setAuthPassword('');
      onAuthSuccess(res.token, res.user);
      if (health?.setupRequired) {
        setHealth((prev) => (prev ? { ...prev, setupRequired: false } : prev));
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateUser = async (
    target: AdminUserRecord,
    patch: { role?: UserRole; status?: UserStatus }
  ) => {
    if (!sessionToken || !backendUrl) return;
    setPendingUserId(target.id);
    setActionFeedback(null);
    try {
      await updateAdminUser(backendUrl, sessionToken, target.id, patch);
      setActionFeedback({ kind: 'ok', text: `Updated ${target.name}.` });
      await loadAdminData();
    } catch (err) {
      setActionFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to update user.',
      });
    } finally {
      setPendingUserId(null);
    }
  };

  const handleDeleteUser = async (target: AdminUserRecord) => {
    if (!sessionToken || !backendUrl) return;
    setPendingUserId(target.id);
    setActionFeedback(null);
    try {
      await deleteAdminUser(backendUrl, sessionToken, target.id);
      setConfirmDeleteId(null);
      setActionFeedback({ kind: 'ok', text: `Deleted ${target.name}.` });
      await loadAdminData();
    } catch (err) {
      setActionFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete user.',
      });
    } finally {
      setPendingUserId(null);
    }
  };

  const isVerifiedAdmin = Boolean(
    backendUrl && sessionToken && currentUser && currentUser.role === 'admin' && overview
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#222236] pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">
            Protected Operations Console
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#F4F4FA]">
            Admin Dashboard
          </h1>
          <p className="mt-1.5 text-sm text-[#A5A6C0]">
            Server-verified usage analytics, style popularity, generation outcomes, and user access control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isVerifiedAdmin && (
            <>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                disabled={loadingData}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-3 py-2 text-xs font-medium text-[#E4E5F2] transition hover:border-[#4F46E5] hover:bg-[#1B1B2E] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-3 py-2 text-xs font-medium text-[#E4E5F2] transition hover:border-[#F43F5E]/60 hover:text-[#FDA4AF]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          )}
        </div>
      </div>

      {/* Disconnected or Unreachable Backend View */}
      {(!backendUrl || !health?.ok) && (
        <div className="grid gap-6 lg:grid-cols-5">
          <section className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 lg:col-span-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2D2D48] bg-[#171726]">
                <Server className="h-5 w-5 text-[#818CF8]" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-[#F4F4FA]">
                  Backend connection required
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#A5A6C0]">
                  ThumbCraft keeps the editor static for GitHub Pages and never fabricates users,
                  analytics, or administrator permissions in browser storage. Connect the included{' '}
                  <code className="rounded bg-[#1A1A2C] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
                    backend/
                  </code>{' '}
                  service to unlock real metrics and server-verified admin access.
                </p>
              </div>
            </div>

            <form onSubmit={handleConnectSubmit} className="mt-6 space-y-3">
              <label htmlFor="admin-backend-url" className="block text-xs font-medium text-[#C8C9DC]">
                Backend Server Base URL (HTTPS or localhost)
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F91]" />
                  <input
                    id="admin-backend-url"
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder="https://your-thumbcraft-api.example.com"
                    className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] py-2.5 pl-9 pr-3 text-sm text-[#F4F4FA] placeholder-[#5F6180] focus:border-[#6366F1] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingHealth}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
                >
                  {checkingHealth ? 'Checking...' : 'Connect'}
                </button>
              </div>
              <p className="text-xs text-[#8D8FA8]">
                Only this server URL is saved in your browser. Passwords, session tokens, and roles are never written to localStorage.
              </p>
            </form>

            {healthError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#FECDD3]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{healthError}</span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3 border-t border-[#222236] pt-4">
              <button
                type="button"
                onClick={() => onNavigate('create')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A5B4FC] hover:text-white"
              >
                Continue using Thumbnail Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="text-xs font-medium text-[#8D8FA8] hover:text-[#E4E5F2]"
              >
                Read Privacy &amp; Storage Policy
              </button>
            </div>
          </section>

          <aside className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 lg:col-span-2">
            <h3 className="text-sm font-semibold text-[#F4F4FA]">Deployment checklist</h3>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-[#A5A6C0]">
              <li className="flex gap-2.5">
                <span className="mt-0.5 font-mono text-[#818CF8]">01</span>
                <span>
                  Download the project ZIP and deploy the{' '}
                  <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">backend/</code> folder
                  to Render, Railway, Fly.io, or a Node 18+ VPS.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 font-mono text-[#818CF8]">02</span>
                <span>
                  Set <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">CORS_ORIGIN</code>{' '}
                  to your GitHub Pages origin and generate a strong{' '}
                  <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">SESSION_SECRET</code>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 font-mono text-[#818CF8]">03</span>
                <span>
                  Optionally set{' '}
                  <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">ADMIN_EMAIL</code> and{' '}
                  <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">
                    ADMIN_PASSWORD_HASH
                  </code>
                  , or claim the single first-run admin account below once connected.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 font-mono text-[#818CF8]">04</span>
                <span>
                  Set <code className="rounded bg-[#1A1A2C] px-1 text-[#D6D7E8]">GEMINI_API_KEY</code>{' '}
                  only on the backend if you want server-side AI concept generation.
                </span>
              </li>
            </ol>
          </aside>
        </div>
      )}

      {/* Backend Connected, Not Signed In */}
      {backendUrl && health?.ok && !currentUser && (
        <div className="mx-auto max-w-lg rounded-2xl border border-[#242438] bg-[#10101A] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2D2D48] bg-[#171726]">
              {health.setupRequired ? (
                <KeyRound className="h-5 w-5 text-[#818CF8]" />
              ) : (
                <Lock className="h-5 w-5 text-[#818CF8]" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#F4F4FA]">
                {health.setupRequired ? 'Initial Admin Setup' : 'Administrator Sign In'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#A5A6C0]">
                {health.setupRequired
                  ? 'No administrator exists yet on this backend. Create the first admin account once — this route locks permanently after completion.'
                  : 'Sign in with a server-verified administrator account. Session tokens stay in memory only.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {health.setupRequired && (
              <div>
                <label htmlFor="setup-admin-name" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                  Full Name
                </label>
                <input
                  id="setup-admin-name"
                  type="text"
                  required
                  minLength={2}
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
                />
              </div>
            )}
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                Email Address
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={8}
                autoComplete={health.setupRequired ? 'new-password' : 'current-password'}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FECDD3]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {authSubmitting
                ? 'Verifying...'
                : health.setupRequired
                  ? 'Create Admin Account'
                  : 'Sign In to Admin'}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[#222236] pt-4 text-xs text-[#8D8FA8]">
            <span className="truncate pr-2">Server: {backendUrl}</span>
            <button
              type="button"
              onClick={() => onSaveBackendUrl('')}
              className="shrink-0 text-[#A5B4FC] hover:text-white"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}

      {/* Signed In as Standard User (Forbidden) */}
      {backendUrl && health?.ok && currentUser && currentUser.role !== 'admin' && (
        <div className="mx-auto max-w-lg rounded-2xl border border-[#F43F5E]/35 bg-[#14101A] p-6 text-center sm:p-8">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10">
            <ShieldCheck className="h-5 w-5 text-[#FDA4AF]" />
          </div>
          <h2 className="text-lg font-semibold text-[#F4F4FA]">Administrator role required</h2>
          <p className="mt-2 text-sm text-[#C8C9DC]">
            You are signed in as <strong>{currentUser.email}</strong> ({currentUser.role}). Only
            server-verified administrator accounts can view analytics or manage users.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg border border-[#343452] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA] hover:border-[#6366F1]"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white"
            >
              Open My Projects
            </button>
          </div>
        </div>
      )}

      {/* Loading Admin Metrics */}
      {backendUrl && health?.ok && currentUser?.role === 'admin' && !overview && (
        <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-10 text-center">
          {dataError ? (
            <div className="mx-auto max-w-md space-y-3">
              <AlertCircle className="mx-auto h-6 w-6 text-[#FB7185]" />
              <p className="text-sm font-medium text-[#FECDD3]">{dataError}</p>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="rounded-lg border border-[#2B2B44] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA]"
              >
                Retry
              </button>
            </div>
          ) : (
            <p className="text-sm text-[#A5A6C0]">Loading verified analytics from backend...</p>
          )}
        </div>
      )}

      {/* Verified Admin Dashboard */}
      {isVerifiedAdmin && overview && (
        <div className="space-y-6">
          {/* Sub-navigation bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222236] pb-3">
            <div className="inline-flex rounded-xl border border-[#242438] bg-[#10101A] p-1">
              {(
                [
                  { id: 'overview', label: 'Analytics', icon: BarChart3 },
                  { id: 'users', label: `Users (${overview.totalUsers})`, icon: Users },
                  { id: 'messages', label: `Inbox (${overview.contactCount})`, icon: Inbox },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = section === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSection(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-[#22223A] text-[#F4F4FA]'
                        : 'text-[#8D8FA8] hover:text-[#E4E5F2]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-[#8D8FA8]">
              Signed in as <span className="text-[#E4E5F2]">{currentUser?.email}</span>
              {' · '}
              <button
                type="button"
                onClick={() => onSaveBackendUrl('')}
                className="text-[#A5B4FC] hover:text-white"
              >
                Change server
              </button>
            </div>
          </div>

          {dataError && (
            <div className="flex items-center gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-4 py-2.5 text-xs text-[#FECDD3]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {dataError}
            </div>
          )}

          {actionFeedback && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
                actionFeedback.kind === 'ok'
                  ? 'border-[#6366F1]/40 bg-[#6366F1]/10 text-[#C7D2FE]'
                  : 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FECDD3]'
              }`}
            >
              {actionFeedback.kind === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              {actionFeedback.text}
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
              <p className="text-xs font-medium text-[#8D8FA8]">Total Registered Users</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                {overview.totalUsers.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs text-[#A5A6C0] tabular-nums">
                {overview.activeUsers} active · {overview.adminCount} admin
              </p>
            </div>
            <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
              <p className="text-xs font-medium text-[#8D8FA8]">Total Thumbnails Generated</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                {overview.totalGenerations.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs text-[#A5A6C0] tabular-nums">
                {overview.successfulGenerations} succeeded · {overview.failedGenerations} failed
              </p>
            </div>
            <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
              <p className="text-xs font-medium text-[#8D8FA8]">Generation Success Rate</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                {overview.totalGenerations > 0 ? `${overview.successRate}%` : '—'}
              </p>
              <p className="mt-1.5 text-xs text-[#A5A6C0]">
                {overview.totalGenerations > 0
                  ? 'Across all logged server events'
                  : 'No generation events recorded yet'}
              </p>
            </div>
            <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
              <p className="text-xs font-medium text-[#8D8FA8]">Suspended Accounts</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                {overview.suspendedUsers.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs text-[#A5A6C0] tabular-nums">
                {overview.contactCount} inbox {overview.contactCount === 1 ? 'message' : 'messages'}
              </p>
            </div>
          </div>

          {section === 'overview' && (
            <>
              <div className="grid gap-6 lg:grid-cols-3">
                {/* Daily / Weekly / Monthly Usage Chart */}
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6 lg:col-span-2">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[#F4F4FA]">Usage Analytics</h2>
                      <p className="text-xs text-[#8D8FA8]">
                        {timeframe === 'daily'
                          ? 'Last 14 days (UTC)'
                          : timeframe === 'weekly'
                            ? 'Last 8 weeks (Monday start)'
                            : 'Last 6 months'}
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-[#242438] bg-[#0B0B13] p-0.5">
                      {(['daily', 'weekly', 'monthly'] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTimeframe(tf)}
                          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition ${
                            timeframe === tf
                              ? 'bg-[#22223A] text-[#F4F4FA]'
                              : 'text-[#8D8FA8] hover:text-[#E4E5F2]'
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>
                  <UsageBarChart buckets={overview[timeframe]} />
                </section>

                {/* Success vs Failed Breakdown */}
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <h2 className="text-base font-semibold text-[#F4F4FA]">Generation Outcomes</h2>
                  <p className="mb-5 text-xs text-[#8D8FA8]">Successful vs. failed runs</p>
                  <OutcomeRing
                    success={overview.successfulGenerations}
                    failed={overview.failedGenerations}
                    successRate={overview.successRate}
                  />
                </section>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Popular Styles */}
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <h2 className="text-base font-semibold text-[#F4F4FA]">
                    Popular Thumbnail Styles
                  </h2>
                  <p className="mb-4 text-xs text-[#8D8FA8]">
                    Ranked by successful generation events
                  </p>
                  {overview.popularStyles.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] py-10 text-center text-xs text-[#8D8FA8]">
                      No style data recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {overview.popularStyles.map((item) => (
                        <div key={item.style} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#E4E5F2]">{item.style}</span>
                            <span className="tabular-nums text-[#A5A6C0]">
                              {item.count} ({item.sharePct}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[#19192A]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#3B82F6]"
                              style={{ width: `${Math.max(4, item.sharePct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent User Registrations */}
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-semibold text-[#F4F4FA]">
                        Recent Registrations
                      </h2>
                      <p className="text-xs text-[#8D8FA8]">Latest accounts created on server</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="text-xs font-medium text-[#A5B4FC] hover:text-white"
                    >
                      Manage all
                    </button>
                  </div>
                  {overview.recentRegistrations.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] py-10 text-center text-xs text-[#8D8FA8]">
                      No users registered yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#222236] text-[#8D8FA8]">
                            <th className="pb-2 font-medium">User</th>
                            <th className="pb-2 font-medium">Role</th>
                            <th className="pb-2 font-medium text-right">Joined</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1D1D2F]">
                          {overview.recentRegistrations.slice(0, 6).map((u) => (
                            <tr key={u.id}>
                              <td className="py-2.5 pr-3">
                                <p className="font-medium text-[#F4F4FA]">{u.name}</p>
                                <p className="text-[#8D8FA8]">{u.email}</p>
                              </td>
                              <td className="py-2.5 pr-3 capitalize text-[#C8C9DC]">{u.role}</td>
                              <td className="py-2.5 text-right tabular-nums text-[#8D8FA8]">
                                {formatShortDate(u.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {section === 'users' && (
            <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
              <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F91]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] py-2 pl-9 pr-3 text-xs text-[#F4F4FA] placeholder-[#5F6180] focus:border-[#6366F1] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filter by role"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                    className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2] focus:border-[#6366F1] focus:outline-none"
                  >
                    <option value="all">All roles</option>
                    <option value="admin">Admins</option>
                    <option value="user">Users</option>
                  </select>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
                    className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2] focus:border-[#6366F1] focus:outline-none"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222236] text-[#8D8FA8]">
                      <th className="pb-2.5 font-medium">User</th>
                      <th className="pb-2.5 font-medium">Role</th>
                      <th className="pb-2.5 font-medium">Status</th>
                      <th className="pb-2.5 font-medium text-right">Runs</th>
                      <th className="pb-2.5 font-medium">Joined</th>
                      <th className="pb-2.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1D2F]">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#8D8FA8]">
                          No users match the current filters.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const isSelf = u.id === currentUser?.id;
                        const busy = pendingUserId === u.id;
                        return (
                          <tr key={u.id}>
                            <td className="py-3 pr-3">
                              <p className="font-medium text-[#F4F4FA]">
                                {u.name}
                                {isSelf && (
                                  <span className="ml-2 text-[11px] font-normal text-[#818CF8]">
                                    (You)
                                  </span>
                                )}
                              </p>
                              <p className="text-[#8D8FA8]">{u.email}</p>
                            </td>
                            <td className="py-3 pr-3 capitalize text-[#C8C9DC]">{u.role}</td>
                            <td className="py-3 pr-3">
                              <span
                                className={
                                  u.status === 'active' ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'
                                }
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-right tabular-nums text-[#E4E5F2]">
                              {u.generationCount}
                            </td>
                            <td className="py-3 pr-3 tabular-nums text-[#8D8FA8]">
                              {formatShortDate(u.createdAt)}
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy || isSelf}
                                  onClick={() =>
                                    void handleUpdateUser(u, {
                                      role: u.role === 'admin' ? 'user' : 'admin',
                                    })
                                  }
                                  className="rounded-md border border-[#2B2B44] bg-[#141422] px-2.5 py-1 text-[11px] text-[#E4E5F2] hover:border-[#6366F1] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || isSelf}
                                  onClick={() =>
                                    void handleUpdateUser(u, {
                                      status: u.status === 'active' ? 'suspended' : 'active',
                                    })
                                  }
                                  className="rounded-md border border-[#2B2B44] bg-[#141422] px-2.5 py-1 text-[11px] text-[#E4E5F2] hover:border-[#F59E0B] disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {u.status === 'active' ? 'Suspend' : 'Activate'}
                                </button>
                                {confirmDeleteId === u.id ? (
                                  <button
                                    type="button"
                                    disabled={busy || isSelf}
                                    onClick={() => void handleDeleteUser(u)}
                                    className="rounded-md border border-[#F43F5E]/60 bg-[#F43F5E]/20 px-2.5 py-1 text-[11px] font-medium text-[#FECDD3]"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${u.name}`}
                                    disabled={busy || isSelf}
                                    onClick={() => setConfirmDeleteId(u.id)}
                                    className="rounded-md border border-[#2B2B44] bg-[#141422] p-1 text-[#A5A6C0] hover:border-[#F43F5E]/60 hover:text-[#FDA4AF] disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'messages' && (
            <section className="rounded-2xl border border-[#242438] bg-[#10101A] p-6">
              <h2 className="text-base font-semibold text-[#F4F4FA]">Contact Submissions</h2>
              <p className="mb-5 text-xs text-[#8D8FA8]">
                Messages sent from the Contact page when connected to this backend
              </p>
              {messages.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] py-12 text-center text-xs text-[#8D8FA8]">
                  No contact messages received yet.
                </p>
              ) : (
                <div className="divide-y divide-[#222236]">
                  {messages.map((m) => (
                    <article key={m.id} className="py-4 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#F4F4FA]">{m.subject}</h3>
                        <span className="text-xs tabular-nums text-[#8D8FA8]">
                          {formatRelativeDate(m.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#A5B4FC]">
                        {m.name} · {m.email}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#C8C9DC]">
                        {m.message}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
