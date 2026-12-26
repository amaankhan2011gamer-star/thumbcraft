import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Menu,
  Palette,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  SAMPLE_DAILY_USAGE,
  SAMPLE_DATA_DISCLAIMER,
  SAMPLE_DIRECTORY_USERS,
  SAMPLE_MONTHLY_USAGE,
  SAMPLE_OVERVIEW_METRICS,
  SAMPLE_POPULAR_STYLES,
  SAMPLE_RECENT_ACTIVITY,
} from '../data/adminPreviewSample';
import type {
  AdminOverview,
  AdminUserRecord,
  AuthUser,
  BackendHealth,
  ContactMessageRecord,
  GenerationHistoryEntry,
  ThumbnailProject,
  UsageBucket,
  UserRole,
  UserStatus,
} from '../types';
import {
  computeSuccessRate,
  formatRelativeDate,
  formatShortDate,
  getPeakBucketTotal,
  isAllowedBackendUrl,
  normalizeBackendUrl,
  summarizeStyleCounts,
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
  isDefaultBackend?: boolean;
  onSaveBackendUrl: (url: string) => void;
  onResetBackendUrl?: () => void;
  sessionToken: string | null;
  currentUser: AuthUser | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onNavigate: (view: 'create' | 'projects' | 'login' | 'privacy') => void;
  projects?: ThumbnailProject[];
  history?: GenerationHistoryEntry[];
}

type SidebarSection =
  | 'overview'
  | 'analytics'
  | 'styles'
  | 'activity'
  | 'users'
  | 'backend';

type Timeframe = 'daily' | 'monthly';
type LiveTimeframe = 'daily' | 'weekly' | 'monthly';
type LiveSection = 'overview' | 'users' | 'messages';

function SampleTag({ label = 'Sample Data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center whitespace-nowrap font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#C4B5FD]">
      {label}
    </span>
  );
}

function UsageBarChart({
  buckets,
  emptyHint,
}: {
  buckets: UsageBucket[];
  emptyHint?: string;
}) {
  const peak = getPeakBucketTotal(buckets);
  const totalInPeriod = buckets.reduce((acc, b) => acc + b.total, 0);

  if (totalInPeriod === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] px-6 text-center">
        <BarChart3 className="mb-2 h-5 w-5 text-[#6D6F91]" />
        <p className="text-sm font-medium text-[#D6D7E8]">No generation activity in this window</p>
        <p className="mt-1 text-xs text-[#8D8FA8]">
          {emptyHint ||
            'Usage bars update automatically as signed-in users generate or export thumbnails.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto pb-1">
        <div
          className="grid min-w-[460px] items-end gap-2 pt-4"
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
                <span className="text-[11px] font-medium tabular-nums text-[#8D8FA8] opacity-85 group-hover:text-[#F4F4FA]">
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
    <div className="flex flex-col items-center gap-5">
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

const SIDEBAR_ITEMS: Array<{
  id: SidebarSection;
  label: string;
  hint: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', hint: 'KPIs & local summary', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', hint: 'Daily & monthly charts', icon: BarChart3 },
  { id: 'styles', label: 'Popular Styles', hint: 'Style distribution', icon: Palette },
  { id: 'activity', label: 'Recent Activity', hint: 'Sample & local log', icon: Activity },
  { id: 'users', label: 'User Management', hint: 'Locked preview table', icon: Users },
  { id: 'backend', label: 'Live Backend', hint: 'Server-verified auth', icon: Server },
];

export function AdminDashboardView({
  backendUrl,
  isDefaultBackend = true,
  onSaveBackendUrl,
  onResetBackendUrl,
  sessionToken,
  currentUser,
  onAuthSuccess,
  onLogout,
  onNavigate,
  projects = [],
  history = [],
}: AdminDashboardViewProps) {
  const [section, setSection] = useState<SidebarSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sample preview chart & filter states (UI demonstration only)
  const [previewTimeframe, setPreviewTimeframe] = useState<Timeframe>('daily');
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewRoleFilter, setPreviewRoleFilter] = useState<'all' | UserRole>('all');
  const [previewStatusFilter, setPreviewStatusFilter] = useState<'all' | UserStatus>('all');
  const [previewPlanFilter, setPreviewPlanFilter] = useState<'all' | 'Free' | 'Pro' | 'Team'>(
    'all'
  );

  // Real local browser analytics (computed from user's own localStorage data)
  const localStats = useMemo(() => {
    const succeeded = history.filter((h) => h.status === 'success').length;
    const failed = history.filter((h) => h.status === 'failed').length;
    return {
      projectCount: projects.length,
      generationCount: history.length,
      succeeded,
      failed,
      successRate: computeSuccessRate(succeeded, failed),
      styles: summarizeStyleCounts(history),
    };
  }, [projects, history]);

  const sampleBuckets = previewTimeframe === 'daily' ? SAMPLE_DAILY_USAGE : SAMPLE_MONTHLY_USAGE;
  const sampleTotals = useMemo(() => {
    const success = sampleBuckets.reduce((acc, b) => acc + b.success, 0);
    const failed = sampleBuckets.reduce((acc, b) => acc + b.failed, 0);
    return {
      success,
      failed,
      successRate: computeSuccessRate(success, failed),
    };
  }, [sampleBuckets]);

  const filteredSampleUsers = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    return SAMPLE_DIRECTORY_USERS.filter((u) => {
      if (previewRoleFilter !== 'all' && u.role !== previewRoleFilter) return false;
      if (previewStatusFilter !== 'all' && u.status !== previewStatusFilter) return false;
      if (previewPlanFilter !== 'all' && u.plan !== previewPlanFilter) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [previewSearch, previewRoleFilter, previewStatusFilter, previewPlanFilter]);

  // ---------- Live Backend State (defaults to hosted backend, optional dev override) ----------
  const [urlDraft, setUrlDraft] = useState(backendUrl);
  const [showOverrideForm, setShowOverrideForm] = useState(false);
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthError, setHealthError] = useState('');

  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [liveSection, setLiveSection] = useState<LiveSection>('overview');
  const [liveTimeframe, setLiveTimeframe] = useState<LiveTimeframe>('daily');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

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

  const handleResetToDefault = () => {
    setHealthError('');
    if (onResetBackendUrl) {
      onResetBackendUrl();
    } else {
      onSaveBackendUrl('');
    }
    setShowOverrideForm(false);
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBackendUrl(urlDraft);
    if (!cleaned) {
      handleResetToDefault();
      return;
    }
    if (!isAllowedBackendUrl(cleaned)) {
      setHealthError('Enter an HTTPS URL (or http://localhost:<port> for local development).');
      return;
    }
    setHealthError('');
    onSaveBackendUrl(cleaned);
    setShowOverrideForm(false);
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

  const selectSection = (next: SidebarSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const activeMeta = SIDEBAR_ITEMS.find((item) => item.id === section) ?? SIDEBAR_ITEMS[0];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 animate-fade-up">
      {/* Honest Frontend-Only Security & Sample Data Banner */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#3B335E] bg-[#131124] px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#A78BFA]" aria-hidden="true" />
          <div className="space-y-0.5 text-xs leading-relaxed text-[#D7D5EC]">
            <p className="font-semibold text-[#F4F4FA]">
              Frontend-Only Admin UI Preview · Not Secure Authentication
            </p>
            <p className="text-[#B4B2CE]">
              {SAMPLE_DATA_DISCLAIMER} Static browser code cannot securely verify administrator
              roles or protect live controls, so all mutating admin actions remain locked here.
              Use the <strong className="text-[#E9E7FF]">Live Backend</strong> tab only when
              connected to a server-verified API.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => selectSection('backend')}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#3E3966] bg-[#1C1933] px-3 py-2 text-xs font-medium text-[#E9E7FF] transition hover:border-[#7C3AED] hover:text-white cursor-pointer"
        >
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          {isVerifiedAdmin ? 'Live Admin Active' : 'Live Backend'}
        </button>
      </div>

      {/* Mobile Sidebar Bar */}
      <div className="mb-4 flex items-center justify-between rounded-xl border border-[#242438] bg-[#10101A] px-4 py-3 lg:hidden">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">
            Admin Console
          </p>
          <p className="truncate text-sm font-semibold text-[#F4F4FA]">{activeMeta.label}</p>
        </div>
        <button
          type="button"
          aria-expanded={mobileMenuOpen}
          aria-controls="admin-sidebar-nav"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2E2E4A] bg-[#171726] px-3 text-xs font-medium text-[#E4E5F2] cursor-pointer"
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          Menu
        </button>
      </div>

      {/* Main Responsive Sidebar + Workspace Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_minmax(0,1fr)] items-start">
        {/* Sidebar Rail */}
        <aside
          id="admin-sidebar-nav"
          aria-label="Admin dashboard navigation"
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } rounded-2xl border border-[#242438] bg-[#0F0F19] p-3 lg:sticky lg:top-20 lg:block`}
        >
          <div className="mb-3 border-b border-[#1E1E32] px-3 pb-3 pt-1">
            <p className="font-display text-sm font-bold text-[#F4F4FA]">Admin Dashboard</p>
            <p className="mt-0.5 text-[11px] text-[#8D8FA8]">
              {section === 'backend' ? 'Server-verified mode' : 'Read-only UI preview'}
            </p>
          </div>

          <nav className="space-y-1">
            {SIDEBAR_ITEMS.slice(0, 5).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#5B21B6]/35 to-[#2563EB]/20 text-white border border-[#5B4BB7]/60'
                      : 'border border-transparent text-[#A5A6C0] hover:bg-[#171726] hover:text-[#F4F4FA]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#A78BFA]' : 'text-[#77799B]'}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold">{item.label}</span>
                    <span className="block truncate text-[10px] text-[#8587A3]">{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="my-3 border-t border-[#1E1E32]" />

          <button
            type="button"
            onClick={() => selectSection('backend')}
            aria-current={section === 'backend' ? 'page' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
              section === 'backend'
                ? 'bg-gradient-to-r from-[#5B21B6]/35 to-[#2563EB]/20 text-white border border-[#5B4BB7]/60'
                : 'border border-transparent text-[#A5A6C0] hover:bg-[#171726] hover:text-[#F4F4FA]'
            }`}
          >
            <Server
              className={`h-4 w-4 shrink-0 ${
                section === 'backend' ? 'text-[#A78BFA]' : 'text-[#77799B]'
              }`}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block truncate text-xs font-semibold">Live Backend</span>
              <span className="block truncate text-[10px] text-[#8587A3]">
                {isVerifiedAdmin ? 'Connected (admin)' : 'Optional server API'}
              </span>
            </span>
          </button>

          {/* Real Browser Snapshot inside Sidebar */}
          <div className="mt-4 rounded-xl border border-[#202034] bg-[#0B0B13] p-3 text-[11px]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#818CF8]">
              Real Local Data
            </p>
            <div className="mt-2 space-y-1.5 text-[#A5A6C0]">
              <div className="flex justify-between">
                <span>Saved projects</span>
                <span className="font-semibold tabular-nums text-[#F4F4FA]">
                  {localStats.projectCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Local runs</span>
                <span className="font-semibold tabular-nums text-[#F4F4FA]">
                  {localStats.generationCount}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[#26263E] bg-[#141422] py-1.5 text-[11px] font-medium text-[#D6D7E8] hover:border-[#6366F1] hover:text-white cursor-pointer"
            >
              Back to Studio
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Main Workspace Panel */}
        <div className="min-w-0 space-y-6">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-3 border-b border-[#222236] pb-5 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">
                  {section === 'backend' ? 'Server-Verified Mode' : 'UI Design Preview'}
                </p>
                {section !== 'backend' && <SampleTag />}
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#F4F4FA] sm:text-3xl">
                {activeMeta.label}
              </h1>
              <p className="mt-1 text-sm text-[#A5A6C0]">
                {section === 'overview' &&
                  'Overview cards, charts, popular styles, and recent activity. Demonstration figures are marked Sample Data.'}
                {section === 'analytics' &&
                  'Daily and monthly thumbnail generation charts (sample design preview) alongside your real local browser totals.'}
                {section === 'styles' &&
                  'Popular thumbnail styles breakdown comparing sample design layout data with your local browser usage.'}
                {section === 'activity' &&
                  'Recent activity feed preview with clearly labeled sample entries and your real local generation log.'}
                {section === 'users' &&
                  'User management table interface design with working search and filters. Privileged actions are locked.'}
                {section === 'backend' &&
                  'Optional HTTPS server connection for real authentication, real multi-user statistics, and protected admin controls.'}
              </p>
            </div>

            {section === 'backend' && isVerifiedAdmin && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadAdminData()}
                  disabled={loadingData}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-3 py-2 text-xs font-medium text-[#E4E5F2] transition hover:border-[#4F46E5] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-3 py-2 text-xs font-medium text-[#E4E5F2] transition hover:border-[#F43F5E]/60 hover:text-[#FDA4AF] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )}
          </div>

          {/* ===================== OVERVIEW ===================== */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* 3 Requested Overview KPI Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <div className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#A5A6C0]">
                      <Users className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
                      Total Users
                    </span>
                    <SampleTag label="Sample" />
                  </div>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                    {SAMPLE_OVERVIEW_METRICS.totalUsers.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-xs text-[#8D8FA8]">
                    {SAMPLE_OVERVIEW_METRICS.monthlyGrowthLabel}
                  </p>
                </div>

                <div className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#A5A6C0]">
                      <BarChart3 className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                      Thumbnails Generated
                    </span>
                    <SampleTag label="Sample" />
                  </div>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                    {SAMPLE_OVERVIEW_METRICS.thumbnailsGenerated.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-xs text-[#8D8FA8]">
                    {SAMPLE_OVERVIEW_METRICS.generationTrendLabel}
                  </p>
                </div>

                <div className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:col-span-2 xl:col-span-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-[#A5A6C0]">
                      <CreditCard className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                      Active Subscriptions
                    </span>
                    <SampleTag label="Sample" />
                  </div>
                  <p className="mt-3 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                    {SAMPLE_OVERVIEW_METRICS.activeSubscriptions.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-xs text-[#8D8FA8]">
                    {SAMPLE_OVERVIEW_METRICS.subscriptionNote}
                  </p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid gap-6 xl:grid-cols-3">
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6 xl:col-span-2">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-semibold text-[#F4F4FA]">
                          {previewTimeframe === 'daily' ? 'Daily Analytics' : 'Monthly Analytics'}
                        </h2>
                        <SampleTag label="Sample" />
                      </div>
                      <p className="text-xs text-[#8D8FA8]">
                        {previewTimeframe === 'daily'
                          ? 'Illustrative 14-day generation volume'
                          : 'Illustrative 6-month generation volume'}
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-[#242438] bg-[#0B0B13] p-0.5">
                      {(['daily', 'monthly'] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setPreviewTimeframe(tf)}
                          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                            previewTimeframe === tf
                              ? 'bg-[#22223A] text-[#F4F4FA]'
                              : 'text-[#8D8FA8] hover:text-[#E4E5F2]'
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>
                  <UsageBarChart buckets={sampleBuckets} />
                </section>

                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#F4F4FA]">
                        Popular Thumbnail Styles
                      </h2>
                      <p className="text-xs text-[#8D8FA8]">Visual distribution preview</p>
                    </div>
                    <SampleTag label="Sample" />
                  </div>
                  <div className="space-y-3">
                    {SAMPLE_POPULAR_STYLES.map((item) => (
                      <div key={item.style} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#E4E5F2]">{item.style}</span>
                          <span className="tabular-nums text-[#A5A6C0]">
                            {item.count.toLocaleString()} ({item.sharePct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[#19192A]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#3B82F6]"
                            style={{ width: `${item.sharePct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Recent Activity + Real Local Browser Card */}
              <div className="grid gap-6 xl:grid-cols-3">
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6 xl:col-span-2">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-semibold text-[#F4F4FA]">Recent Activity</h2>
                        <SampleTag label="Sample" />
                      </div>
                      <p className="text-xs text-[#8D8FA8]">
                        Placeholder events showing feed layout &amp; status treatment
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectSection('activity')}
                      className="text-xs font-medium text-[#A5B4FC] hover:text-white cursor-pointer"
                    >
                      View full log
                    </button>
                  </div>
                  <div className="divide-y divide-[#1D1D2F]">
                    {SAMPLE_RECENT_ACTIVITY.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-1.5 py-3 sm:flex-row sm:items-center first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#F4F4FA]">
                            {item.actor}{' '}
                            <span className="font-normal text-[#A5A6C0]">· {item.action}</span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#8D8FA8]">
                            {item.style} ·{' '}
                            <span
                              className={
                                item.status === 'success'
                                  ? 'text-[#A5B4FC]'
                                  : item.status === 'failed'
                                    ? 'text-[#FDA4AF]'
                                    : 'text-[#A5A6C0]'
                              }
                            >
                              {item.status === 'success'
                                ? 'Succeeded'
                                : item.status === 'failed'
                                  ? 'Failed'
                                  : 'Info'}
                            </span>
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#8587A3]">
                          {item.timestampLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#86EFAC]">
                    Functional · Real Local Data
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-[#F4F4FA]">Your Browser</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#A5A6C0]">
                    Actual counts read live from your browser&apos;s localStorage.
                  </p>

                  <dl className="mt-5 space-y-3 border-t border-[#222236] pt-4 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-[#A5A6C0]">Saved Projects</dt>
                      <dd className="font-semibold tabular-nums text-[#F4F4FA]">
                        {localStats.projectCount}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#A5A6C0]">Local Generations</dt>
                      <dd className="font-semibold tabular-nums text-[#F4F4FA]">
                        {localStats.generationCount}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-[#A5A6C0]">Succeeded / Failed</dt>
                      <dd className="font-semibold tabular-nums text-[#F4F4FA]">
                        {localStats.succeeded} / {localStats.failed}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#2E2E4A] bg-[#171726] px-3 py-2 text-xs font-medium text-[#E4E5F2] hover:border-[#6366F1] hover:text-white cursor-pointer"
                  >
                    Open Projects &amp; History
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </section>
              </div>
            </div>
          )}

          {/* ===================== ANALYTICS ===================== */}
          {section === 'analytics' && (
            <div className="space-y-6">
              <div className="grid gap-6 xl:grid-cols-3">
                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6 xl:col-span-2">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-base font-semibold text-[#F4F4FA]">Daily Analytics</h2>
                        <SampleTag label="Sample" />
                      </div>
                      <p className="text-xs text-[#8D8FA8]">
                        Illustrative 14-day stacked generation bar chart
                      </p>
                    </div>
                  </div>
                  <UsageBarChart buckets={SAMPLE_DAILY_USAGE} />
                </section>

                <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                  <div className="mb-5 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-[#F4F4FA]">Sample Outcomes</h2>
                      <p className="text-xs text-[#8D8FA8]">Visual breakdown preview</p>
                    </div>
                    <SampleTag label="Sample" />
                  </div>
                  <OutcomeRing
                    success={sampleTotals.success}
                    failed={sampleTotals.failed}
                    successRate={sampleTotals.successRate}
                  />
                </section>
              </div>

              <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#F4F4FA]">Monthly Analytics</h2>
                    <p className="text-xs text-[#8D8FA8]">
                      Illustrative 6-month generation totals
                    </p>
                  </div>
                  <SampleTag label="Sample" />
                </div>
                <UsageBarChart buckets={SAMPLE_MONTHLY_USAGE} />
              </section>
            </div>
          )}

          {/* ===================== POPULAR STYLES ===================== */}
          {section === 'styles' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#F4F4FA]">
                      Style Popularity Preview
                    </h2>
                    <p className="text-xs text-[#8D8FA8]">Placeholder visual ranking</p>
                  </div>
                  <SampleTag label="Sample" />
                </div>
                <div className="space-y-4">
                  {SAMPLE_POPULAR_STYLES.map((item) => (
                    <div key={item.style} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#E4E5F2]">{item.style}</span>
                        <span className="tabular-nums text-[#A5A6C0]">
                          {item.count.toLocaleString()} ({item.sharePct}%)
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-[#19192A]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#3B82F6]"
                          style={{ width: `${item.sharePct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#F4F4FA]">
                      Your Local Style Usage
                    </h2>
                    <p className="text-xs text-[#8D8FA8]">
                      Real counts from this browser&apos;s generation history
                    </p>
                  </div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#86EFAC]">
                    Live Local
                  </span>
                </div>
                {localStats.styles.length === 0 ? (
                  <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] px-6 text-center">
                    <Palette className="mb-2 h-5 w-5 text-[#6D6F91]" />
                    <p className="text-sm font-medium text-[#D6D7E8]">No local runs yet</p>
                    <p className="mt-1 text-xs text-[#8D8FA8]">
                      Generate concepts or export a thumbnail in Studio to populate your real local
                      breakdown.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {localStats.styles.map((item) => (
                      <div key={item.style} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#E4E5F2]">{item.style}</span>
                          <span className="tabular-nums text-[#A5A6C0]">
                            {item.count} ({item.sharePct}%)
                          </span>
                        </div>
                        <div className="h-2.5 overflow-hidden rounded-full bg-[#19192A]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#3B82F6]"
                            style={{ width: `${Math.max(4, item.sharePct)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== RECENT ACTIVITY ===================== */}
          {section === 'activity' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#F4F4FA]">
                      Sample Activity Feed
                    </h2>
                    <p className="text-xs text-[#8D8FA8]">UI demonstration entries only</p>
                  </div>
                  <SampleTag label="Sample" />
                </div>
                <div className="divide-y divide-[#1D1D2F]">
                  {SAMPLE_RECENT_ACTIVITY.map((item) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F4F4FA]">{item.actor}</p>
                        <span className="font-mono text-[11px] text-[#8587A3]">
                          {item.timestampLabel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#B4B6CC]">{item.action}</p>
                      <p className="mt-1 text-[11px] text-[#8D8FA8]">
                        {item.style} · {item.status}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#F4F4FA]">
                      Your Local Activity
                    </h2>
                    <p className="text-xs text-[#8D8FA8]">
                      Real events recorded in this browser
                    </p>
                  </div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#86EFAC]">
                    Live Local
                  </span>
                </div>
                {history.length === 0 ? (
                  <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[#2A2A42] bg-[#0D0D16] px-6 text-center">
                    <Activity className="mb-2 h-5 w-5 text-[#6D6F91]" />
                    <p className="text-sm font-medium text-[#D6D7E8]">No local events recorded</p>
                    <p className="mt-1 text-xs text-[#8D8FA8]">
                      Create a concept set or export a PNG/JPG to see real entries appear here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#1D1D2F]">
                    {history.slice(0, 8).map((entry) => (
                      <div key={entry.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="max-w-[260px] truncate text-xs font-semibold text-[#F4F4FA]">
                            {entry.prompt || 'Untitled thumbnail'}
                          </p>
                          <span className="font-mono text-[11px] tabular-nums text-[#8587A3]">
                            {formatRelativeDate(entry.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#A5A6C0]">
                          {entry.style} · {entry.aspectRatio} · {entry.source} ·{' '}
                          <span
                            className={
                              entry.status === 'success' ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'
                            }
                          >
                            {entry.status === 'success' ? 'Succeeded' : 'Failed'}
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== USER MANAGEMENT (UI DESIGN PREVIEW) ===================== */}
          {section === 'users' && (
            <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
              <div className="mb-5 flex flex-col gap-3 rounded-xl border border-[#2F2B4C] bg-[#141226] px-4 py-3 text-xs text-[#C8C6E2] sm:flex-row sm:items-center sm:justify-between">
                <span className="inline-flex items-start gap-2">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" aria-hidden="true" />
                  <span>
                    <strong className="text-[#F4F4FA]">Controls locked for safety:</strong> Search
                    and filters work on these placeholder rows to demonstrate the interface design.
                    Role changes, suspension, and deletion require a server-verified admin session.
                  </span>
                </span>
                <SampleTag label="Sample Data" />
              </div>

              <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="relative w-full md:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F91]" />
                  <input
                    type="search"
                    aria-label="Filter sample directory"
                    value={previewSearch}
                    onChange={(e) => setPreviewSearch(e.target.value)}
                    placeholder="Filter sample rows..."
                    className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] py-2 pl-9 pr-3 text-xs text-[#F4F4FA] placeholder-[#5F6180] focus:border-[#6366F1] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filter sample role"
                    value={previewRoleFilter}
                    onChange={(e) => setPreviewRoleFilter(e.target.value as 'all' | UserRole)}
                    className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2] focus:border-[#6366F1] focus:outline-none"
                  >
                    <option value="all">All roles</option>
                    <option value="admin">Admin</option>
                    <option value="user">User</option>
                  </select>
                  <select
                    aria-label="Filter sample status"
                    value={previewStatusFilter}
                    onChange={(e) => setPreviewStatusFilter(e.target.value as 'all' | UserStatus)}
                    className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2] focus:border-[#6366F1] focus:outline-none"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  <select
                    aria-label="Filter sample plan"
                    value={previewPlanFilter}
                    onChange={(e) =>
                      setPreviewPlanFilter(e.target.value as 'all' | 'Free' | 'Pro' | 'Team')
                    }
                    className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2] focus:border-[#6366F1] focus:outline-none"
                  >
                    <option value="all">All plans</option>
                    <option value="Free">Free</option>
                    <option value="Pro">Pro</option>
                    <option value="Team">Team</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#222236] text-[#8D8FA8]">
                      <th className="pb-2.5 font-medium">Placeholder User</th>
                      <th className="pb-2.5 font-medium">Plan</th>
                      <th className="pb-2.5 font-medium">Role</th>
                      <th className="pb-2.5 font-medium">Status</th>
                      <th className="pb-2.5 pr-6 font-medium text-right">Runs</th>
                      <th className="pb-2.5 font-medium">Joined</th>
                      <th className="pb-2.5 font-medium text-right">Admin Actions (Locked)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1D1D2F]">
                    {filteredSampleUsers.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#8D8FA8]">
                          No sample rows match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredSampleUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 pr-3">
                            <p className="font-medium text-[#F4F4FA]">{u.name}</p>
                            <p className="text-[#8D8FA8]">{u.email}</p>
                          </td>
                          <td className="py-3 pr-3 text-[#C8C9DC]">{u.plan}</td>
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
                          <td className="py-3 pr-6 text-right tabular-nums text-[#E4E5F2]">
                            {u.thumbnails}
                          </td>
                          <td className="py-3 pr-3 font-mono text-[11px] text-[#8D8FA8]">
                            {u.joinedLabel}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled
                                title="Disabled in frontend-only UI preview"
                                className="inline-flex cursor-not-allowed items-center gap-1 rounded-md border border-[#24243A] bg-[#13131F] px-2.5 py-1 text-[11px] text-[#7D7F9C] opacity-60"
                              >
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Role
                              </button>
                              <button
                                type="button"
                                disabled
                                title="Disabled in frontend-only UI preview"
                                className="cursor-not-allowed rounded-md border border-[#24243A] bg-[#13131F] px-2.5 py-1 text-[11px] text-[#7D7F9C] opacity-60"
                              >
                                Status
                              </button>
                              <button
                                type="button"
                                disabled
                                aria-label={`Delete disabled for ${u.name}`}
                                title="Disabled in frontend-only UI preview"
                                className="cursor-not-allowed rounded-md border border-[#24243A] bg-[#13131F] p-1 text-[#7D7F9C] opacity-60"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ===================== LIVE BACKEND (SERVER-VERIFIED) ===================== */}
          {section === 'backend' && (
            <div className="space-y-6">
              {showOverrideForm && health?.ok && (
                <section className="rounded-2xl border border-[#2D2D48] bg-[#10101A] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#F4F4FA]">
                        Development URL Override
                      </h3>
                      <p className="mt-0.5 text-xs text-[#A5A6C0]">
                        Currently using{' '}
                        <code className="rounded bg-[#1A1A2C] px-1.5 py-0.5 text-[11px] text-[#C7D2FE]">
                          {backendUrl}
                        </code>
                        {isDefaultBackend ? ' (default hosted backend)' : ' (custom dev override)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOverrideForm(false)}
                      className="text-xs font-medium text-[#8D8FA8] hover:text-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <form onSubmit={handleConnectSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F91]" />
                      <input
                        id="admin-backend-url-inline"
                        type="url"
                        value={urlDraft}
                        onChange={(e) => setUrlDraft(e.target.value)}
                        placeholder="https://thumbcraft-s17f.onrender.com"
                        className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] py-2 pl-9 pr-3 text-sm text-[#F4F4FA] placeholder-[#5F6180] focus:border-[#6366F1] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={checkingHealth}
                      className="inline-flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                    >
                      {checkingHealth ? 'Checking...' : 'Save Override'}
                    </button>
                    {!isDefaultBackend && (
                      <button
                        type="button"
                        onClick={handleResetToDefault}
                        className="inline-flex shrink-0 items-center justify-center rounded-lg border border-[#343452] bg-[#181828] px-4 py-2 text-xs font-medium text-[#E4E5F2] hover:border-[#6366F1] cursor-pointer"
                      >
                        Reset to Default
                      </button>
                    )}
                  </form>
                  {healthError && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FECDD3]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{healthError}</span>
                    </div>
                  )}
                </section>
              )}

              {(!backendUrl || !health?.ok) && (
                <div className="grid gap-6 xl:grid-cols-5">
                  <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-6 xl:col-span-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2D2D48] bg-[#171726]">
                        <Server className="h-5 w-5 text-[#818CF8]" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-[#F4F4FA]">
                          {checkingHealth
                            ? 'Connecting to ThumbCraft backend...'
                            : 'Backend connection status'}
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-[#A5A6C0]">
                          Active server:{' '}
                          <code className="break-all rounded bg-[#1A1A2C] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
                            {backendUrl}
                          </code>
                          {isDefaultBackend ? ' (default hosted backend)' : ' (dev override)'}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#8D8FA8]">
                          ThumbCraft connects to the hosted backend automatically for every visitor.
                          If the server is waking up from sleep, wait a moment and click Retry.
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={checkingHealth}
                        onClick={() => void checkBackend(backendUrl)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                        {checkingHealth ? 'Checking...' : 'Retry Connection'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOverrideForm((prev) => !prev)}
                        className="inline-flex items-center justify-center rounded-lg border border-[#2B2B44] bg-[#161624] px-3.5 py-2 text-xs font-medium text-[#E4E5F2] hover:border-[#6366F1] cursor-pointer"
                      >
                        {showOverrideForm ? 'Hide Dev Override' : 'Development URL Override'}
                      </button>
                      {!isDefaultBackend && (
                        <button
                          type="button"
                          onClick={handleResetToDefault}
                          className="inline-flex items-center justify-center rounded-lg border border-[#343452] bg-[#181828] px-3.5 py-2 text-xs font-medium text-[#C7D2FE] hover:border-[#6366F1] cursor-pointer"
                        >
                          Reset to Default
                        </button>
                      )}
                    </div>

                    {healthError && (
                      <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3.5 py-2.5 text-xs text-[#FECDD3]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{healthError}</span>
                      </div>
                    )}

                    {showOverrideForm && (
                      <form
                        onSubmit={handleConnectSubmit}
                        className="mt-5 space-y-3 border-t border-[#222236] pt-5"
                      >
                        <label
                          htmlFor="admin-backend-url"
                          className="block text-xs font-medium text-[#C8C9DC]"
                        >
                          Development Override URL (HTTPS or http://localhost)
                        </label>
                        <div className="flex flex-col gap-2.5 sm:flex-row">
                          <div className="relative flex-1">
                            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D6F91]" />
                            <input
                              id="admin-backend-url"
                              type="url"
                              value={urlDraft}
                              onChange={(e) => setUrlDraft(e.target.value)}
                              placeholder="https://thumbcraft-s17f.onrender.com"
                              className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] py-2.5 pl-9 pr-3 text-sm text-[#F4F4FA] placeholder-[#5F6180] focus:border-[#6366F1] focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={checkingHealth}
                            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#4F46E5] bg-[#1E1B3A] px-4 py-2.5 text-xs font-medium text-[#E0E7FF] transition hover:bg-[#27234B] disabled:opacity-60 cursor-pointer"
                          >
                            {checkingHealth ? 'Checking...' : 'Save Override'}
                          </button>
                        </div>
                        <p className="text-xs text-[#8D8FA8]">
                          Only this optional override URL is stored locally. Passwords, session
                          tokens, and roles are never written to localStorage.
                        </p>
                      </form>
                    )}
                  </section>

                  <aside className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-6 xl:col-span-2">
                    <h3 className="text-sm font-semibold text-[#F4F4FA]">
                      What is functional vs. preview
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#A5A6C0]">
                      <li>
                        <strong className="text-[#86EFAC]">Functional now:</strong> Concept
                        generator, editor, PNG/JPG export, localStorage projects &amp; history,
                        sidebar navigation, and sample user filters.
                      </li>
                      <li>
                        <strong className="text-[#C4B5FD]">Visual preview only:</strong> Total
                        Users, Active Subscriptions, Daily/Monthly sample charts, Sample Activity,
                        and User Management action buttons.
                      </li>
                      <li>
                        <strong className="text-[#E4E5F2]">Server-verified:</strong> Real logins,
                        server-enforced admin access, live analytics, and contact inbox delivery.
                      </li>
                    </ul>
                  </aside>
                </div>
              )}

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
                        <label
                          htmlFor="setup-admin-name"
                          className="mb-1.5 block text-xs font-medium text-[#C8C9DC]"
                        >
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
                      <label
                        htmlFor="admin-email"
                        className="mb-1.5 block text-xs font-medium text-[#C8C9DC]"
                      >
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
                      <label
                        htmlFor="admin-password"
                        className="mb-1.5 block text-xs font-medium text-[#C8C9DC]"
                      >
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
                      className="w-full rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
                    >
                      {authSubmitting
                        ? 'Verifying...'
                        : health.setupRequired
                          ? 'Create Admin Account'
                          : 'Sign In to Admin'}
                    </button>
                  </form>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#222236] pt-4 text-xs text-[#8D8FA8]">
                    <span className="truncate pr-2">
                      Server: {backendUrl}
                      {isDefaultBackend ? ' (default)' : ' (dev override)'}
                    </span>
                    <div className="flex shrink-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowOverrideForm((prev) => !prev)}
                        className="text-[#A5B4FC] hover:text-white cursor-pointer"
                      >
                        Dev override
                      </button>
                      {!isDefaultBackend && (
                        <button
                          type="button"
                          onClick={handleResetToDefault}
                          className="text-[#C4B5FD] hover:text-white cursor-pointer"
                        >
                          Reset to default
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {backendUrl && health?.ok && currentUser && currentUser.role !== 'admin' && (
                <div className="mx-auto max-w-lg rounded-2xl border border-[#F43F5E]/35 bg-[#14101A] p-6 text-center sm:p-8">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10">
                    <ShieldCheck className="h-5 w-5 text-[#FDA4AF]" />
                  </div>
                  <h2 className="text-lg font-semibold text-[#F4F4FA]">
                    Administrator role required
                  </h2>
                  <p className="mt-2 text-sm text-[#C8C9DC]">
                    You are signed in as <strong>{currentUser.email}</strong> ({currentUser.role}).
                    Only server-verified administrator accounts can view live backend analytics or
                    manage users.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={onLogout}
                      className="rounded-lg border border-[#343452] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA] hover:border-[#6366F1] cursor-pointer"
                    >
                      Sign Out
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('projects')}
                      className="rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                    >
                      Open My Projects
                    </button>
                  </div>
                </div>
              )}

              {backendUrl && health?.ok && currentUser?.role === 'admin' && !overview && (
                <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-10 text-center">
                  {dataError ? (
                    <div className="mx-auto max-w-md space-y-3">
                      <AlertCircle className="mx-auto h-6 w-6 text-[#FB7185]" />
                      <p className="text-sm font-medium text-[#FECDD3]">{dataError}</p>
                      <button
                        type="button"
                        onClick={() => void loadAdminData()}
                        className="rounded-lg border border-[#2B2B44] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA] cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-[#A5A6C0]">
                      Loading verified analytics from backend...
                    </p>
                  )}
                </div>
              )}

              {isVerifiedAdmin && overview && (
                <div className="space-y-6">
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
                        const active = liveSection === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setLiveSection(tab.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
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
                        onClick={() => setShowOverrideForm((prev) => !prev)}
                        className="text-[#A5B4FC] hover:text-white cursor-pointer"
                      >
                        Dev override
                      </button>
                      {!isDefaultBackend && (
                        <>
                          {' · '}
                          <button
                            type="button"
                            onClick={handleResetToDefault}
                            className="text-[#C4B5FD] hover:text-white cursor-pointer"
                          >
                            Reset to default
                          </button>
                        </>
                      )}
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

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
                      <p className="text-xs font-medium text-[#8D8FA8]">Total Registered Users</p>
                      <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                        {overview.totalUsers.toLocaleString()}
                      </p>
                      <p className="mt-1.5 text-xs tabular-nums text-[#A5A6C0]">
                        {overview.activeUsers} active · {overview.adminCount} admin
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-5">
                      <p className="text-xs font-medium text-[#8D8FA8]">
                        Total Thumbnails Generated
                      </p>
                      <p className="mt-2 text-3xl font-semibold tabular-nums text-[#F4F4FA]">
                        {overview.totalGenerations.toLocaleString()}
                      </p>
                      <p className="mt-1.5 text-xs tabular-nums text-[#A5A6C0]">
                        {overview.successfulGenerations} succeeded · {overview.failedGenerations}{' '}
                        failed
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
                      <p className="mt-1.5 text-xs tabular-nums text-[#A5A6C0]">
                        {overview.contactCount} inbox{' '}
                        {overview.contactCount === 1 ? 'message' : 'messages'}
                      </p>
                    </div>
                  </div>

                  {liveSection === 'overview' && (
                    <div className="grid gap-6 xl:grid-cols-3">
                      <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6 xl:col-span-2">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="text-base font-semibold text-[#F4F4FA]">
                              Live Usage Analytics
                            </h2>
                            <p className="text-xs text-[#8D8FA8]">
                              {liveTimeframe === 'daily'
                                ? 'Last 14 days (UTC)'
                                : liveTimeframe === 'weekly'
                                  ? 'Last 8 weeks'
                                  : 'Last 6 months'}
                            </p>
                          </div>
                          <div className="inline-flex rounded-lg border border-[#242438] bg-[#0B0B13] p-0.5">
                            {(['daily', 'weekly', 'monthly'] as const).map((tf) => (
                              <button
                                key={tf}
                                type="button"
                                onClick={() => setLiveTimeframe(tf)}
                                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                                  liveTimeframe === tf
                                    ? 'bg-[#22223A] text-[#F4F4FA]'
                                    : 'text-[#8D8FA8] hover:text-[#E4E5F2]'
                                }`}
                              >
                                {tf}
                              </button>
                            ))}
                          </div>
                        </div>
                        <UsageBarChart buckets={overview[liveTimeframe]} />
                      </section>

                      <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-5 sm:p-6">
                        <h2 className="text-base font-semibold text-[#F4F4FA]">
                          Generation Outcomes
                        </h2>
                        <p className="mb-5 text-xs text-[#8D8FA8]">Successful vs. failed runs</p>
                        <OutcomeRing
                          success={overview.successfulGenerations}
                          failed={overview.failedGenerations}
                          successRate={overview.successRate}
                        />
                      </section>
                    </div>
                  )}

                  {liveSection === 'users' && (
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
                            aria-label="Filter live users by role"
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                            className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2]"
                          >
                            <option value="all">All roles</option>
                            <option value="admin">Admins</option>
                            <option value="user">Users</option>
                          </select>
                          <select
                            aria-label="Filter live users by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
                            className="rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2 text-xs text-[#E4E5F2]"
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
                                    <td className="py-3 pr-3 capitalize text-[#C8C9DC]">
                                      {u.role}
                                    </td>
                                    <td className="py-3 pr-3">
                                      <span
                                        className={
                                          u.status === 'active'
                                            ? 'text-[#86EFAC]'
                                            : 'text-[#FDA4AF]'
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
                                          className="rounded-md border border-[#2B2B44] bg-[#141422] px-2.5 py-1 text-[11px] text-[#E4E5F2] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                                        >
                                          {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busy || isSelf}
                                          onClick={() =>
                                            void handleUpdateUser(u, {
                                              status:
                                                u.status === 'active' ? 'suspended' : 'active',
                                            })
                                          }
                                          className="rounded-md border border-[#2B2B44] bg-[#141422] px-2.5 py-1 text-[11px] text-[#E4E5F2] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                                        >
                                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                                        </button>
                                        {confirmDeleteId === u.id ? (
                                          <button
                                            type="button"
                                            disabled={busy || isSelf}
                                            onClick={() => void handleDeleteUser(u)}
                                            className="rounded-md border border-[#F43F5E]/60 bg-[#F43F5E]/20 px-2.5 py-1 text-[11px] font-medium text-[#FECDD3] cursor-pointer"
                                          >
                                            Confirm
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            aria-label={`Delete ${u.name}`}
                                            disabled={busy || isSelf}
                                            onClick={() => setConfirmDeleteId(u.id)}
                                            className="rounded-md border border-[#2B2B44] bg-[#141422] p-1 text-[#A5A6C0] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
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

                  {liveSection === 'messages' && (
                    <section className="min-w-0 rounded-2xl border border-[#242438] bg-[#10101A] p-6">
                      <h2 className="text-base font-semibold text-[#F4F4FA]">
                        Contact Submissions
                      </h2>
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
                                <h3 className="text-sm font-semibold text-[#F4F4FA]">
                                  {m.subject}
                                </h3>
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
          )}
        </div>
      </div>
    </div>
  );
}
