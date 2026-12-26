import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CreateView } from './components/CreateView';
import { EditorView } from './components/EditorView';
import { ProjectsView } from './components/ProjectsView';
import { PricingView } from './components/PricingView';
import { ApiIntegrationModal } from './components/ApiIntegrationModal';
import {
  STUDIO_TEMPLATES,
  createProjectFromConcept,
  createProjectFromTemplate,
  type StudioTemplate,
} from './data/templates';
import {
  deleteProjectById,
  loadAiEndpointConfig,
  loadProjects,
  loadUsage,
  resetUsage,
  saveAiEndpointConfig,
  saveUsage,
  upsertProject,
} from './utils/storage';
import { downloadSourceProjectZip } from './utils/zipExporter';
import type {
  AppView,
  AspectRatio,
  ConceptVariation,
  ThumbnailProject,
  ThumbnailStyle,
  UsageState,
} from './types';

interface ToastState {
  message: string;
  tone: 'info' | 'error';
}

const VALID_VIEWS: AppView[] = ['create', 'editor', 'projects', 'pricing'];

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
  const [aiEndpointUrl, setAiEndpointUrl] = useState<string>(
    () => loadAiEndpointConfig().endpointUrl
  );
  const [showAiGuide, setShowAiGuide] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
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

  const handleDownloadSource = async () => {
    setDownloadingZip(true);
    try {
      await downloadSourceProjectZip();
      notify('Downloaded thumbcraft-github-pages.zip (ready to push to GitHub).');
    } catch {
      notify('Could not package the ZIP archive in this browser.', 'error');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#09090F] text-[#F4F4FA]">
      <Header
        activeView={view}
        onNavigate={navigate}
        onDownloadSource={handleDownloadSource}
        downloadingZip={downloadingZip}
      />

      <main className="flex-1">
        {view === 'create' && (
          <CreateView
            usage={usage}
            aiEndpointUrl={aiEndpointUrl}
            onConceptConsumed={handleConceptConsumed}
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
      </main>

      <Footer
        onNavigate={navigate}
        onOpenAiGuide={() => setShowAiGuide(true)}
        onDownloadSource={handleDownloadSource}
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
