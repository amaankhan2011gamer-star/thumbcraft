import { useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Mail, Send, Server } from 'lucide-react';
import { submitContactRequest } from '../utils/backendClient';

interface ContactViewProps {
  backendUrl: string;
  onNavigate: (view: 'admin' | 'privacy') => void;
}

export function ContactView({ backendUrl, onNavigate }: ContactViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backendUrl) {
      setStatus({
        kind: 'err',
        text: 'No backend server is connected yet, so form submissions cannot be delivered.',
      });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      await submitContactRequest(backendUrl, { name, email, subject, message });
      setStatus({
        kind: 'ok',
        text: 'Your message was received and saved to the administrator inbox.',
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to send message right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyDraft = async () => {
    const draft = `Name: ${name}\nEmail: ${email}\nSubject: ${subject}\n\n${message}`;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[#222236] pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8D8FA8]">Support</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#F4F4FA]">
          Contact
        </h1>
        <p className="mt-2 text-sm text-[#A5A6C0]">
          Questions about templates, exports, self-hosting, or team plans? Send a message below.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6 lg:col-span-2">
          {!backendUrl && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#3B3B5C] bg-[#151526] px-4 py-3 text-xs leading-relaxed text-[#C8C9DC]">
              <Server className="mt-0.5 h-4 w-4 shrink-0 text-[#818CF8]" />
              <div>
                <p className="font-medium text-[#F4F4FA]">Static GitHub Pages mode</p>
                <p className="mt-0.5 text-[#A5A6C0]">
                  No backend endpoint is connected, so messages are not sent to any server. Connect the optional backend in{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="text-[#A5B4FC] underline underline-offset-2 hover:text-white"
                  >
                    Admin setup
                  </button>{' '}
                  to enable inbox delivery, or copy your draft below.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contact-email" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="contact-message" className="mb-1.5 block text-xs font-medium text-[#C8C9DC]">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                minLength={10}
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-[#2B2B44] bg-[#0B0B13] px-3 py-2.5 text-sm text-[#F4F4FA] focus:border-[#6366F1] focus:outline-none"
              />
            </div>

            {status && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                  status.kind === 'ok'
                    ? 'border-[#6366F1]/40 bg-[#6366F1]/10 text-[#C7D2FE]'
                    : 'border-[#F43F5E]/40 bg-[#F43F5E]/10 text-[#FECDD3]'
                }`}
              >
                {status.kind === 'ok' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{status.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={submitting || !backendUrl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#6366F1] to-[#7C3AED] px-4 py-2.5 text-sm font-medium text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyDraft()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B2B44] bg-[#141422] px-4 py-2.5 text-xs font-medium text-[#E4E5F2] hover:border-[#6366F1]"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Draft copied' : 'Copy Draft'}
              </button>
            </div>
          </form>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-[#242438] bg-[#10101A] p-6">
            <Mail className="mb-3 h-5 w-5 text-[#818CF8]" />
            <h2 className="text-sm font-semibold text-[#F4F4FA]">How messages work</h2>
            <p className="mt-2 text-xs leading-relaxed text-[#A5A6C0]">
              When the optional backend is deployed and connected, submissions are validated and stored directly in the server inbox for verified administrators.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="mt-4 text-xs font-medium text-[#A5B4FC] hover:text-white"
            >
              View Privacy Policy
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
