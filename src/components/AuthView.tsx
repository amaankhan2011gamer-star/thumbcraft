import { PROVIDERS, firebaseProvider, type ProviderName } from '../utils/firebaseAuth';
import { fetchMeRequest } from '../utils/backendClient';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { AuthUser, BackendHealth } from '../types';
import { formatShortDate } from '../utils/analytics';
import {
  fetchBackendHealth,
  loginRequest,
  registerRequest,
} from '../utils/backendClient';

interface AuthViewProps {
  backendUrl: string;
  currentUser: AuthUser | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onNavigate: (view: 'create' | 'projects' | 'admin' | 'privacy') => void;
}

export function AuthView({
  backendUrl,
  currentUser,
  onAuthSuccess,
  onLogout,
  onNavigate,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthChecked, setHealthChecked] = useState(false);

  const checkHealth = useCallback(async () => {
    if (!backendUrl) {
      setHealth(null);
      setHealthChecked(true);
      return;
    }
    setCheckingHealth(true);
    setHealthChecked(false);
    try {
      const res = await fetchBackendHealth(backendUrl);
      setHealth(res);
    } catch {
      setHealth(null);
    } finally {
      setCheckingHealth(false);
      setHealthChecked(true);
    }
  }, [backendUrl]);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const handleProvider = async (name: ProviderName) => {
    if (!backendUrl) return;
    try {
      const token = await firebaseProvider(name);
      onAuthSuccess(token, (await fetchMeRequest(backendUrl, token)).user);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backendUrl) {
      setError('No backend URL is configured.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await loginRequest(backendUrl, email, password)
          : await registerRequest(backendUrl, name, email, password);
      setPassword('');
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the ThumbCraft server. Please try again in a moment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2D2D48] bg-[#171726]">
              <ShieldCheck className="h-5 w-5 text-[#818CF8]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#F4F4FA]">
                {currentUser.name}
              </h1>
              <p className="text-sm text-[#A5A6C0]">{currentUser.email}</p>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-[#222236] py-4 text-xs">
            <div>
              <dt className="text-[#8D8FA8]">Server Role</dt>
              <dd className="mt-1 font-medium capitalize text-[#F4F4FA]">{currentUser.role}</dd>
            </div>
            <div>
              <dt className="text-[#8D8FA8]">Member Since</dt>
              <dd className="mt-1 font-medium tabular-nums text-[#F4F4FA]">
                {formatShortDate(currentUser.createdAt)}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-[#8D8FA8]">
            Your session token is held in memory only for this browser tab and clears automatically
            when you refresh or sign out.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Projects &amp; History
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="rounded-lg border border-[#343452] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA] hover:border-[#6366F1] cursor-pointer"
              >
                Open Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-4 py-2 text-xs font-medium text-[#E4E5F2] hover:border-[#F43F5E]/60 hover:text-[#FDA4AF] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <div className="mb-6 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">
          ThumbCraft Accounts
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#F4F4FA]">
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </h1>
        <p className="mt-2 text-sm text-[#A5A6C0]">
          Sign in or create a standard creator account to sync your generation history.
        </p>
      </div>

      <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 sm:p-8">
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#242438] bg-[#0B0B13] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition cursor-pointer ${
              mode === 'login' ? 'bg-[#22223A] text-[#F4F4FA]' : 'text-[#8D8FA8] hover:text-white'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition cursor-pointer ${
              mode === 'register'
                ? 'bg-[#22223A] text-[#F4F4FA]'
                : 'text-[#8D8FA8] hover:text-white'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register
          </button>
        </div>

        {healthChecked && !health?.ok && (
          <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                The authentication server is waking up or temporarily unreachable. You can still
                submit once ready, or continue creating thumbnails locally.
              </span>
            </div>
            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={checkingHealth}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/35 px-2 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/15 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${checkingHealth ? 'animate-spin' : ''}`} />
              Retry
            </button>
          </div>
        )}

        <div className="mb-4 grid gap-2">
          {PROVIDERS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => handleProvider(name)}
              className="min-h-[42px] rounded-lg border border-[#2A2A44] text-sm font-semibold text-white cursor-pointer hover:border-violet-500"
            >
              Continue with {name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
              />
            </div>
          )}
          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-[#C8C9DC]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
            />
            {mode === 'register' && (
              <p className="mt-1 text-[11px] text-[#8D8FA8]">
                Minimum 8 characters. New accounts always receive standard user permissions.
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FECDD3]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !backendUrl}
            className="w-full rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Standard Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-[#8D8FA8]">
          Sessions stay in memory only and never use localStorage. See our{' '}
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="text-[#A5B4FC] hover:text-white cursor-pointer"
          >
            Privacy Policy
          </button>
          .
        </p>
      </div>
    </div>
  );
}
