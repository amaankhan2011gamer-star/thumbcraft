import type { AppView } from '../types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onOpenAiGuide: () => void;
  onDownloadSource: () => void;
  signedInName?: string | null;
}

export function Footer({
  onNavigate,
  onOpenAiGuide,
  onDownloadSource,
  signedInName,
}: FooterProps) {
  return (
    <footer className="mt-14 border-t border-[#181828] bg-[#08080E]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#8787A4] sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <p>ThumbCraft · Static YouTube Thumbnail Studio</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Editor
          </button>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Projects
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Pricing
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            {signedInName ? `Account` : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="hover:text-white cursor-pointer transition-colors"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={onOpenAiGuide}
            className="hover:text-white cursor-pointer transition-colors"
          >
            AI Backend Guide
          </button>
          <button
            type="button"
            onClick={onDownloadSource}
            className="text-violet-300 hover:text-white cursor-pointer transition-colors"
          >
            Download Source ZIP
          </button>
        </div>
      </div>
    </footer>
  );
}
