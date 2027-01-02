import { completeRedirect } from './utils/firebaseAuth';
import { fetchMeRequest } from './utils/backendClient';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CreateView } from './components/CreateView';
import { EditorView } from './components/EditorView';
import { ProjectsView } from './components/ProjectsView';
import { PricingView } from './components/PricingView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthView } from './components/AuthView';
import { ContactView } from './components/ContactView';
import { PrivacyView } from './components/PrivacyView';
import { ApiIntegrationModal } from './components/ApiIntegrationModal';
import {
  STUDIO_TEMPLATES,
  createProjectFromConcept,
  createProjectFromTemplate,
  type StudioTemplate,
} from './data/templates';
import {
  fetchMyHistoryRequest,
  logGenerationRequest,
  logoutRequest,
} from './utils/backendClient';
import { resolveBackendUrl } from './utils/analytics';
import {
  appendGenerationHistory,
  clearGenerationHistory,
  deleteProjectById,
  loadAiEndpointConfig,
  loadBackendUrlOverride,
  loadGenerationHistory,
  loadProjects,
  loadUsage,
  resetUsage,
  saveAiEndpointConfig,
  saveBackendUrlOverride,
  saveUsage,
  upsertProject,
} from './utils/storage';
import type {
  AppView,
  AspectRatio,
  AuthUser,
  ConceptVariation,
  GenerationHistoryEntry,
  ThumbnailProject,
  ThumbnailStyle,
  UsageState,
} from './types';

interface ToastState {
  message: string;
  tone: 'info' | 'error';
}

const VALID_VIEWS: AppView[] = [
  'create',
  'editor',
  'projects',
  'pricing',
  'admin',
  'login',
  'contact',
  'privacy',
];

function parseHashView(): AppView {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (VALID_VIEWS.includes(raw as AppView)) {
    return raw as AppView;
  }
  return 'create';
}

export function App() {
  const [view, setView] = useState<AppView>(() => parseHashView());
  const [projects, setProjects] = useState<ThumbnailProject[]>(() => loadProjects());
  const [activeProject, setActiveProject] = useState<ThumbnailProject>(() => {
    const saved = loadProjects();
    return saved[0] ?? createProjectFromTemplate(STUDIO_TEMPLATES[0], '16:9');
  });
  const [usage, setUsage] = useState<UsageState>(() => loadUsage());
  const [localHistory, setLocalHistory] = useState<GenerationHistoryEntry[]>(() =>
    loadGenerationHistory()
  );
  const [remoteHistory, setRemoteHistory] = useState<GenerationHistoryEntry[]>([]);
  const [aiEndpointUrl, setAiEndpointUrl] = useState<string>(
    () => loadAiEndpointConfig().endpointUrl
  );

  // Optional dev backend override only (HTTPS/localhost). Auth token and role NEVER enter localStorage.
  const [backendOverride, setBackendOverride] = useState<string>(() => loadBackendUrlOverride());
  const backendUrl = useMemo(
    () => resolveBackendUrl(backendOverride, import.meta.env.VITE_BACKEND_URL, window.location.origin),
    [backendOverride]
  );
  const isDefaultBackend = !backendOverride;
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [showAiGuide, setShowAiGuide] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Sync view with URL hash so refresh & browser back/forward always work on GitHub Pages
  useEffect(() => {
    const onHashChange = () => setView(parseHashView());
    window.addEventListener('hashchange', onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/create');
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Load account history from server when signed in
  useEffect(() => {
    let active = true;
    if (!backendUrl || !sessionToken) {
      setRemoteHistory([]);
      return;
    }
    fetchMyHistoryRequest(backendUrl, sessionToken)
      .then((res) => {
        if (active && Array.isArray(res.history)) {
          setRemoteHistory(res.history);
        }
      })
      .catch(() => {
        // Keep UI clean; local history remains visible
      });
    return () => {
      active = false;
    };
  }, [backendUrl, sessionToken]);

  const combinedHistory = useMemo(() => {
    const map = new Map<string, GenerationHistoryEntry>();
    for (const item of [...remoteHistory, ...localHistory]) {
      map.set(item.id, item);
    }
    return Array.from(map.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 120);
  }, [remoteHistory, localHistory]);

  const navigate = (nextView: AppView) => {
    setView(nextView);
    const targetHash = `#/${nextView}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const notify = (message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
  };

  const handleSaveBackendUrl = useCallback(
    (url: string) => {
      const savedOverride = saveBackendUrlOverride(url);
      const nextResolved = resolveBackendUrl(savedOverride, import.meta.env.VITE_BACKEND_URL, window.location.origin);
      setBackendOverride(savedOverride);
      if (nextResolved !== backendUrl) {
        setSessionToken(null);
        setCurrentUser(null);
        setRemoteHistory([]);
      }
    },
    [backendUrl]
  );

  const handleResetBackendUrl = useCallback(() => {
    handleSaveBackendUrl('');
  }, [handleSaveBackendUrl]);

  const handleAuthSuccess = useCallback((token: string, user: AuthUser) => {
    setSessionToken(token);
    setCurrentUser(user);
    setToast({ message: `Signed in as ${user.name}.`, tone: 'info' });
  }, []);

  useEffect(() => {
    if (!backendUrl) return;
    completeRedirect()
      .then(async (token) => {
        if (token) handleAuthSuccess(token, (await fetchMeRequest(backendUrl, token)).user);
      })
      .catch((err) => setToast({ message: err instanceof Error ? err.message : 'Sign-in failed.', tone: 'error' }));
  }, [backendUrl, handleAuthSuccess]);

  const handleLogout = useCallback(() => {
    const tokenToRevoke = sessionToken;
    const urlToRevoke = backendUrl;
    setSessionToken(null);
    setCurrentUser(null);
    setRemoteHistory([]);
    if (tokenToRevoke && urlToRevoke) {
      void logoutRequest(urlToRevoke, tokenToRevoke).catch(() => {
        // Session already cleared from React memory
      });
    }
    setToast({ message: 'Signed out.', tone: 'info' });
  }, [sessionToken, backendUrl]);

  const handleRecordGeneration = useCallback(
    (partial: Omit<GenerationHistoryEntry, 'id' | 'createdAt'>) => {
      const entry: GenerationHistoryEntry = {
        ...partial,
        id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      setLocalHistory(appendGenerationHistory(entry));
      if (backendUrl && sessionToken) {
        void logGenerationRequest(backendUrl, sessionToken, partial)
          .then((res) => {
            setRemoteHistory((prev) => [res.entry, ...prev].slice(0, 100));
          })
          .catch(() => {
            // Keep local history intact if backend temporarily unreachable
          });
      }
    },
    [backendUrl, sessionToken]
  );

  const handleClearHistory = () => {
    clearGenerationHistory();
    setLocalHistory([]);
    notify('Cleared local browser generation history.');
  };

  const handleConceptConsumed = () => {
    setUsage((prev) => {
      const next = { ...prev, conceptsUsed: prev.conceptsUsed + 1 };
      saveUsage(next);
      return next;
    });
  };

  const handleExportConsumed = () => {
    setUsage((prev) => {
      const next = { ...prev, exportsUsed: prev.exportsUsed + 1 };
      saveUsage(next);
      return next;
    });
    handleRecordGeneration({
      prompt: activeProject.title,
      style: activeProject.style,
      aspectRatio: activeProject.aspectRatio,
      status: 'success',
      source: 'export',
    });
  };

  const handleResetUsage = () => {
    const fresh = resetUsage();
    setUsage(fresh);
    notify('Local usage counters reset.');
  };

  const handleOpenTemplate = (template: StudioTemplate, ratio: AspectRatio) => {
    const project = createProjectFromTemplate(template, ratio);
    setActiveProject(project);
    navigate('editor');
  };

  const handleOpenConcept = (
    concept: ConceptVariation,
    style: ThumbnailStyle,
    ratio: AspectRatio,
    referencePreviewUrl?: string
  ) => {
    const project = createProjectFromConcept(concept, style, ratio, referencePreviewUrl);
    setActiveProject(project);
    navigate('editor');
  };

  const handleSaveProject = (project: ThumbnailProject) => {
    setActiveProject(project);
    setProjects(upsertProject(project));
  };

  const handleDuplicateProject = (project: ThumbnailProject) => {
    const copy: ThumbnailProject = {
      ...project,
      id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `${project.title} Copy`,
      updatedAt: Date.now(),
    };
    setProjects(upsertProject(copy));
    notify(`Duplicated "${project.title}".`);
  };

  const handleDeleteProject = (id: string) => {
    setProjects(deleteProjectById(id));
    notify('Project deleted from browser storage.');
  };

  const handleSaveEndpoint = (url: string) => {
    setAiEndpointUrl(url);
    saveAiEndpointConfig({ endpointUrl: url });
    notify(url ? 'Saved custom AI proxy endpoint.' : 'Switched to built-in concept generator.');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#09090F] text-[#F4F4FA]">
      <Header
        activeView={view}
        onNavigate={navigate}
        signedInName={currentUser?.name ?? null}
      />

      <main className="flex-1">
        {view === 'create' && (
          <CreateView
            usage={usage}
            aiEndpointUrl={aiEndpointUrl}
            sessionToken={sessionToken}
            onSignIn={() => navigate('login')}
            onConceptConsumed={handleConceptConsumed}
            onRecordGeneration={handleRecordGeneration}
            onOpenTemplate={handleOpenTemplate}
            onOpenConcept={handleOpenConcept}
            onGoPricing={() => navigate('pricing')}
            onOpenAiGuide={() => setShowAiGuide(true)}
            onNotify={notify}
          />
        )}
        {view === 'editor' && (
          <EditorView
            project={activeProject}
            usage={usage}
            onSaveProject={handleSaveProject}
            onExportConsumed={handleExportConsumed}
            onNotify={notify}
          />
        )}
        {view === 'projects' && (
          <ProjectsView
            projects={projects}
            history={combinedHistory}
            onClearHistory={handleClearHistory}
            onOpenProject={(p) => {
              setActiveProject(p);
              navigate('editor');
            }}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onCreateNew={() => navigate('create')}
            onNotify={notify}
          />
        )}
        {view === 'pricing' && (
          <PricingView
            usage={usage}
            onStartFree={() => navigate('create')}
            onResetUsage={handleResetUsage}
            onOpenAiGuide={() => setShowAiGuide(true)}
          />
        )}
        {view === 'admin' && (
          <AdminDashboardView
            backendUrl={backendUrl}
            isDefaultBackend={isDefaultBackend}
            onSaveBackendUrl={handleSaveBackendUrl}
            onResetBackendUrl={handleResetBackendUrl}
            sessionToken={sessionToken}
            currentUser={currentUser}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onNavigate={(target) => navigate(target)}
            projects={projects}
            history={combinedHistory}
          />
        )}
        {view === 'login' && (
          <AuthView
            backendUrl={backendUrl}
            currentUser={currentUser}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onNavigate={(target) => navigate(target)}
          />
        )}
        {view === 'contact' && (
          <ContactView
            backendUrl={backendUrl}
            onNavigate={(target) => navigate(target)}
          />
        )}
        {view === 'privacy' && (
          <PrivacyView onNavigate={(target) => navigate(target)} />
        )}
      </main>

      <Footer
        onNavigate={navigate}
        onOpenAiGuide={() => setShowAiGuide(true)}
        signedInName={currentUser?.name ?? null}
      />

      {showAiGuide && (
        <ApiIntegrationModal
          endpointUrl={aiEndpointUrl}
          onSaveEndpoint={handleSaveEndpoint}
          onClose={() => setShowAiGuide(false)}
        />
      )}

      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl animate-fade-up ${
            toast.tone === 'error'
              ? 'border-red-500/40 bg-[#1B1016] text-red-100'
              : 'border-violet-500/40 bg-[#141326] text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" aria-hidden="true" />
          )}
          <span className="leading-relaxed">{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="ml-1 text-white/60 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
