import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  LogIn,
  LogOut,
  Server,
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
  const [healthChecked, setHealthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    if (!backendUrl) {
      setHealth(null);
      setHealthChecked(true);
      return;
    }
    setHealthChecked(false);
    fetchBackendHealth(backendUrl)
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      })
      .finally(() => {
        if (active) setHealthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [backendUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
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
            Your session token is held in memory only for this browser tab and clears automatically when you refresh or sign out.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2 text-xs font-medium text-white"
            >
              Projects &amp; History
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            {currentUser.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="rounded-lg border border-[#343452] bg-[#181828] px-4 py-2 text-xs font-medium text-[#F4F4FA] hover:border-[#6366F1]"
              >
                Open Admin Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-4 py-2 text-xs font-medium text-[#E4E5F2] hover:border-[#F43F5E]/60 hover:text-[#FDA4AF]"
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
          Sync generation history across sessions when connected to your hosted ThumbCraft backend.
        </p>
      </div>

      {!backendUrl || (healthChecked && !health?.ok) ? (
        <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2D2D48] bg-[#171726]">
              <Server className="h-5 w-5 text-[#818CF8]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F4F4FA]">
                No authentication backend connected
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#A5A6C0]">
                You can keep creating, editing, saving, and downloading thumbnails locally without an account. To enable real sign-in and account registration, connect the optional{' '}
                <code className="rounded bg-[#1A1A2C] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
                  backend/
                </code>{' '}
                service from the Admin setup screen.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 border-t border-[#222236] pt-5">
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-xs font-medium text-white"
            >
              Configure Backend
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="rounded-lg border border-[#2B2B44] bg-[#141422] px-4 py-2.5 text-xs font-medium text-[#E4E5F2] hover:border-[#6366F1]"
            >
              Continue Locally
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 sm:p-8">
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#242438] bg-[#0B0B13] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                mode === 'register'
                  ? 'bg-[#22223A] text-[#F4F4FA]'
                  : 'text-[#8D8FA8] hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register
            </button>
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
              <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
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
                <p className="mt-1 text-[11px] text-[#8D8FA8]">Minimum 8 characters.</p>
              )}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[#F43F5E]/40 bg-[#F43F5E]/10 px-3 py-2 text-xs text-[#FECDD3]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Standard Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-[#8D8FA8]">
            Sessions are kept in memory only. See our{' '}
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="text-[#A5B4FC] hover:text-white"
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>
      )}
    </div>
  );
}
