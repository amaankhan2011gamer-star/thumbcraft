import { useState } from 'react';
import { Check, Info, ShieldCheck, X } from 'lucide-react';
import { isValidOptionalEndpoint } from '../utils/conceptEngine';

interface ApiIntegrationModalProps {
  endpointUrl: string;
  onSaveEndpoint: (url: string) => void;
  onClose: () => void;
}

export function ApiIntegrationModal({
  endpointUrl,
  onSaveEndpoint,
  onClose,
}: ApiIntegrationModalProps) {
  const [value, setValue] = useState(endpointUrl);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    const trimmed = value.trim();
    if (trimmed && !isValidOptionalEndpoint(trimmed)) {
      setError('Enter a valid https:// endpoint URL (or http://localhost for local testing).');
      return;
    }
    setError('');
    onSaveEndpoint(trimmed);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-backend-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-[#2C2C46] bg-[#10101C] p-6 animate-fade-up">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-violet-400" aria-hidden="true" />
            <h2 id="ai-backend-title" className="font-display text-lg font-bold text-white">
              Optional Live AI Backend
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close AI backend guide"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9A9AB5] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#C4C4DC]">
          ThumbCraft runs completely free on GitHub Pages with built-in smart concept blueprints,
          layered canvas editing, studio templates, and PNG/JPG exports. No API key is needed.
        </p>

        <div className="mt-4 rounded-lg border border-[#23233A] bg-[#0A0A12] p-4 text-xs leading-relaxed text-[#A8A8C4]">
          <div className="flex items-center gap-2 font-semibold text-white">
            <Info className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>Why keys never go in GitHub Pages</span>
          </div>
          <p className="mt-1.5">
            Static sites expose all bundled JavaScript to visitors. If you want paid LLM or raster
            image generation, deploy a lightweight serverless proxy (Cloudflare Worker, Vercel
            Function, or Netlify Function) that stores{' '}
            <span className="font-mono text-violet-300">GEMINI_API_KEY</span> server-side and
            returns JSON concepts over CORS.
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#8F8FB0]">
            POST /concepts &rarr; &#123; prompt, style, aspectRatio &#125; &rarr; &#123; concepts: ConceptVariation[] &#125;
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="optional-endpoint" className="block text-xs font-semibold text-white">
            Custom HTTPS proxy URL <span className="font-normal text-[#8787A4]">(optional)</span>
          </label>
          <input
            id="optional-endpoint"
            type="url"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="https://thumbcraft-proxy.your-domain.workers.dev/concepts"
            className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#272740] bg-[#090912] px-3 text-xs text-white placeholder-[#686884] focus:border-violet-500"
          />
          {error && (
            <p role="alert" className="mt-1.5 text-xs text-red-300">
              {error}
            </p>
          )}
          <p className="mt-1.5 text-[11px] text-[#7E7E9C]">
            Stored only in this browser&apos;s localStorage. Leave blank to use the built-in offline concept generator.
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          {value.trim() && (
            <button
              type="button"
              onClick={() => {
                setValue('');
                onSaveEndpoint('');
                setError('');
              }}
              className="min-h-[40px] rounded-lg border border-[#2B2B44] px-3.5 text-xs font-semibold text-[#C4C4DC] hover:text-white cursor-pointer"
            >
              Use Built-In Only
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer hover:from-violet-500 hover:to-blue-500"
          >
            {saved && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{saved ? 'Saved' : 'Save Setting'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
