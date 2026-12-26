import { useMemo, useState } from 'react';
import { Copy, Download, FolderOpen, Plus, Search, Trash2 } from 'lucide-react';
import { ALL_STYLES } from '../data/templates';
import { generateThumbnailDataUrl } from '../utils/canvasRenderer';
import { sanitizeFilename } from '../utils/canvasMath';
import type { ThumbnailProject, ThumbnailStyle } from '../types';

interface ProjectsViewProps {
  projects: ThumbnailProject[];
  onOpenProject: (project: ThumbnailProject) => void;
  onDuplicateProject: (project: ThumbnailProject) => void;
  onDeleteProject: (id: string) => void;
  onCreateNew: () => void;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

export function ProjectsView({
  projects,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onCreateNew,
  onNotify,
}: ProjectsViewProps) {
  const [query, setQuery] = useState('');
  const [filterStyle, setFilterStyle] = useState<'All' | ThumbnailStyle>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'title'>('newest');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (filterStyle !== 'All' && p.style !== filterStyle) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.style.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) =>
      sortBy === 'title' ? a.title.localeCompare(b.title) : b.updatedAt - a.updatedAt
    );
  }, [projects, query, filterStyle, sortBy]);

  const handleQuickExport = async (project: ThumbnailProject) => {
    try {
      const url = await generateThumbnailDataUrl(project, 'image/png', 1);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${sanitizeFilename(project.title)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onNotify(`Downloaded "${project.title}" as PNG.`);
    } catch {
      onNotify('Could not export project image.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8 animate-fade-up">
      <div className="flex flex-col gap-4 border-b border-[#1D1D2E] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Saved Projects</h1>
          <p className="mt-1.5 text-sm text-[#9C9CB8]">
            Stored locally in your browser via localStorage so your drafts persist across refreshes.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer hover:from-violet-500 hover:to-blue-500"
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> New Thumbnail
        </button>
      </div>

      {/* Filter & sort bar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D7D98]"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search saved projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="min-h-[40px] w-full rounded-lg border border-[#25253B] bg-[#10101B] pl-9 pr-3 text-sm text-white placeholder-[#71718D]"
            />
          </div>

          <select
            aria-label="Sort projects"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'title')}
            className="min-h-[40px] rounded-lg border border-[#25253B] bg-[#10101B] px-3 text-xs font-medium text-[#D8D8EC]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="title">Sort: Title A–Z</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...ALL_STYLES] as Array<'All' | ThumbnailStyle>).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStyle(s)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filterStyle === s
                  ? 'bg-violet-600 text-white'
                  : 'border border-[#24243B] bg-[#10101B] text-[#9E9EBA] hover:text-white'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-[#202033] bg-[#0F0F1A] px-6 py-16 text-center">
          <FolderOpen className="h-9 w-9 text-violet-400" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-bold text-white">
            {projects.length === 0 ? 'No saved projects yet' : 'No matching projects'}
          </h2>
          <p className="mt-2 max-w-md text-sm text-[#9595B2]">
            {projects.length === 0
              ? 'Open a starter template or generate concept blueprints, then click Save inside the editor to keep your work here.'
              : 'Try adjusting your search or style filter.'}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer hover:from-violet-500 hover:to-blue-500"
            >
              Create First Thumbnail
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const thumbSrc = p.previewDataUrl || p.backgroundUrl;
            const dateStr = new Date(p.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            return (
              <article
                key={p.id}
                className="overflow-hidden rounded-xl border border-[#202033] bg-[#10101B] transition-colors hover:border-violet-500/50"
              >
                <div
                  onClick={() => onOpenProject(p)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onOpenProject(p);
                  }}
                  className="relative aspect-video w-full overflow-hidden bg-[#09090F] cursor-pointer"
                >
                  {thumbSrc ? (
                    <>
                      <img
                        src={thumbSrc}
                        alt={p.title}
                        className="h-full w-full object-cover"
                      />
                      {!p.previewDataUrl && (() => {
                        const head = p.layers.find(
                          (l) => l.kind === 'text' && l.id.startsWith('tx_head')
                        );
                        const badge = p.layers.find(
                          (l) => l.kind === 'text' && l.id.startsWith('tx_badge')
                        );
                        if (!head || head.kind !== 'text') return null;
                        return (
                          <>
                            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                            <div className="absolute inset-x-4 bottom-3.5">
                              {badge && badge.kind === 'text' && (
                                <p className="font-mono text-[10px] font-semibold text-violet-300">
                                  {badge.text}
                                </p>
                              )}
                              <p className="font-display text-lg font-extrabold leading-tight text-white">
                                {head.text}
                              </p>
                            </div>
                          </>
                        );
                      })()}
                    </>
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center p-4 text-center"
                      style={{
                        background: `linear-gradient(135deg, ${p.backgroundColor}, ${p.gradientEndColor})`,
                      }}
                    >
                      <span className="font-display text-lg font-bold text-white">{p.title}</span>
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <h3 className="truncate text-sm font-semibold text-white">{p.title}</h3>
                  <p className="mt-1 text-xs text-[#8D8DA8]">
                    {p.style} · {p.aspectRatio} · Updated {dateStr}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(p)}
                      className="inline-flex min-h-[36px] items-center rounded-lg bg-violet-600/20 px-3 text-xs font-semibold text-violet-100 hover:bg-violet-600/35 cursor-pointer"
                    >
                      Open Editor
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Download ${p.title} as PNG`}
                        onClick={() => handleQuickExport(p)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#26263E] text-[#B8B8D2] hover:text-white cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Duplicate ${p.title}`}
                        onClick={() => onDuplicateProject(p)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#26263E] text-[#B8B8D2] hover:text-white cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${p.title}`}
                        onClick={() => onDeleteProject(p.id)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#26263E] text-red-300 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
