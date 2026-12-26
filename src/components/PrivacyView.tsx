interface PrivacyViewProps {
  onNavigate: (view: 'create' | 'projects' | 'contact') => void;
}

export function PrivacyView({ onNavigate }: PrivacyViewProps) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[#222236] pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">Legal</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#F4F4FA]">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-[#A5A6C0]">
          Effective date: December 25, 2026 · Accurate for both static GitHub Pages mode and self-hosted backend mode.
        </p>
      </div>

      <div className="space-y-8 text-sm leading-relaxed text-[#C8C9DC]">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[#F4F4FA]">1. Local-First Browser Storage</h2>
          <p>
            In default static mode (such as GitHub Pages), ThumbCraft runs entirely in your browser.
            Your saved thumbnail projects, local generation history, monthly usage counters, and any
            optional proxy or backend server URL you enter are stored in your browser&apos;s{' '}
            <code className="rounded bg-[#181828] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
              localStorage
            </code>
            . Uploaded photos are processed locally on your device using HTML5 Canvas and are never
            uploaded to ThumbCraft servers.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[#F4F4FA]">
            2. Authentication &amp; Admin Permissions
          </h2>
          <p>
            Administrator permissions, user roles, passwords, and session tokens are{' '}
            <strong>never</strong> stored in{' '}
            <code className="rounded bg-[#181828] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
              localStorage
            </code>{' '}
            or{' '}
            <code className="rounded bg-[#181828] px-1.5 py-0.5 text-xs text-[#C7D2FE]">
              sessionStorage
            </code>
            . When you connect the optional backend service, session tokens exist solely in browser
            memory for the active tab and are verified on the server for every protected request.
            Passwords on the server are stored exclusively as salted cryptographic hashes.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[#F4F4FA]">
            3. Optional Backend Data Collection
          </h2>
          <p>
            If you or your site operator connect a self-hosted ThumbCraft backend, that server may
            store:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-[#A5A6C0]">
            <li>Account name, email address, role, status, and registration/login timestamps.</li>
            <li>
              Generation event metadata (prompt snippet truncated to 240 characters, thumbnail style,
              aspect ratio, success/failure status, and timestamp) to power usage analytics.
            </li>
            <li>Contact form submissions sent through the Contact page.</li>
          </ul>
          <p className="text-[#A5A6C0]">
            No third-party advertising trackers or hidden analytics pixels are included in this app.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[#F4F4FA]">4. Optional AI Proxy Endpoints</h2>
          <p>
            ThumbCraft does not bundle or expose private API keys in frontend code. If you configure
            an optional HTTPS AI proxy URL, only the video prompt and style you submit are sent to
            that endpoint. Review the privacy practices of whichever server hosts your proxy.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-[#F4F4FA]">5. Managing &amp; Deleting Data</h2>
          <p>
            You can delete saved projects and clear local generation history at any time from{' '}
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-[#A5B4FC] underline underline-offset-2 hover:text-white"
            >
              Projects
            </button>
            , or clear your browser&apos;s site data to remove everything stored locally. For accounts
            on a connected backend, an administrator can remove your account from the Admin Dashboard.
          </p>
        </section>

        <section className="rounded-xl border border-[#242438] bg-[#10101A] p-5 text-xs text-[#A5A6C0]">
          Questions about this policy? Use the{' '}
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="text-[#A5B4FC] underline underline-offset-2 hover:text-white"
          >
            Contact page
          </button>{' '}
          or continue designing in the{' '}
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="text-[#A5B4FC] underline underline-offset-2 hover:text-white"
          >
            Thumbnail Studio
          </button>
          .
        </section>
      </div>
    </div>
  );
}
