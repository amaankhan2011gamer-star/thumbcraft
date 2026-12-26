import { useState } from 'react';
import { Check, Info, RotateCcw, X } from 'lucide-react';
import {
  COMPARISON_ROWS,
  FREE_TIER_LIMITS,
  PAYMENTS_CONNECTED,
  PRICING_PLANS,
  formatPlanPrice,
  type PricingPlan,
} from '../config/plans';
import type { UsageState } from '../types';

interface PricingViewProps {
  usage: UsageState;
  onStartFree: () => void;
  onResetUsage: () => void;
  onOpenAiGuide: () => void;
}

export function PricingView({
  usage,
  onStartFree,
  onResetUsage,
  onOpenAiGuide,
}: PricingViewProps) {
  const [billing, setBilling] = useState<'monthly' | 'annual'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);

  const conceptPct = Math.min(
    100,
    Math.round((usage.conceptsUsed / FREE_TIER_LIMITS.conceptsPerMonth) * 100)
  );
  const exportPct = Math.min(
    100,
    Math.round((usage.exportsUsed / FREE_TIER_LIMITS.exportsPerMonth) * 100)
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8 animate-fade-up">
      <div className="flex flex-col items-start justify-between gap-6 border-b border-[#1D1D2E] pb-8 md:flex-row md:items-end">
        <div className="max-w-xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl [text-wrap:balance]">
            Simple creator pricing, ready to scale.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#9C9CB8] sm:text-base">
            The entire static studio works free on GitHub Pages with no API keys or backend required. Paid tiers are UI-ready for future Stripe checkout on a separate backend.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-[#25253B] bg-[#10101B] p-1">
          <button
            type="button"
            onClick={() => setBilling('monthly')}
            className={`min-h-[36px] rounded-md px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
              billing === 'monthly' ? 'bg-violet-600 text-white' : 'text-[#9E9EBA] hover:text-white'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling('annual')}
            className={`min-h-[36px] rounded-md px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
              billing === 'annual' ? 'bg-violet-600 text-white' : 'text-[#9E9EBA] hover:text-white'
            }`}
          >
            Annual
          </button>
        </div>
      </div>

      {/* Live Monthly Usage Bar */}
      <section className="mt-8 rounded-xl border border-[#202033] bg-[#10101B] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-[#1D1D2F]">
          <p className="text-xs font-semibold text-white">Local browser usage tracker</p>
          <button
            type="button"
            onClick={onResetUsage}
            className="inline-flex min-h-[34px] items-center gap-1.5 self-start sm:self-auto rounded-lg border border-[#2A2A44] px-3 text-xs font-medium text-[#C8C8DE] hover:text-white cursor-pointer transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Local Counter</span>
          </button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#C8C8DE]">Concept blueprint sets</span>
              <span className="font-mono text-white tabular-nums">
                {usage.conceptsUsed} / {FREE_TIER_LIMITS.conceptsPerMonth}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1E1E30]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all"
                style={{ width: `${conceptPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#C8C8DE]">PNG / JPG exports</span>
              <span className="font-mono text-white tabular-nums">
                {usage.exportsUsed} / {FREE_TIER_LIMITS.exportsPerMonth}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1E1E30]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-all"
                style={{ width: `${exportPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Plan Cards */}
      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        {PRICING_PLANS.map((plan) => {
          const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
          return (
            <article
              key={plan.id}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                plan.featured
                  ? 'border-violet-500/70 bg-[#131224]'
                  : 'border-[#202033] bg-[#10101B]'
              }`}
            >
              <div>
                <h2 className="font-display text-xl font-bold text-white">{plan.name}</h2>
                <p className="mt-1 text-xs text-[#9595B2]">{plan.audience}</p>
                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-semibold text-white tabular-nums">
                    {formatPlanPrice(price)}
                  </span>
                  <span className="text-xs text-[#8D8DA8]">
                    {price === 0
                      ? 'USD / month'
                      : billing === 'annual' && plan.annualPrice < plan.monthlyPrice
                        ? 'USD / month, billed annually'
                        : 'USD / month'}
                  </span>
                </div>

                <ul className="mt-6 space-y-2.5 text-sm text-[#CACAE0]">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-violet-400"
                        aria-hidden="true"
                      />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (plan.id === 'free') onStartFree();
                  else setSelectedPlan(plan);
                }}
                className={`mt-7 min-h-[44px] w-full rounded-lg px-4 text-sm font-semibold cursor-pointer transition-all ${
                  plan.featured
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white hover:from-violet-500 hover:to-blue-500'
                    : 'border border-[#2D2D48] bg-[#141422] text-white hover:border-violet-500/60'
                }`}
              >
                {plan.ctaLabel}
              </button>
            </article>
          );
        })}
      </div>

      {/* Concrete Feature Matrix */}
      <section className="mt-12 overflow-hidden rounded-xl border border-[#202033] bg-[#10101B]">
        <div className="border-b border-[#202033] px-5 py-4">
          <h2 className="font-display text-lg font-bold text-white">Plan Comparison</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#1E1E30] text-xs text-[#8D8DA8]">
                <th className="px-5 py-3 font-medium">Feature</th>
                <th className="px-5 py-3 font-medium text-right">Free</th>
                <th className="px-5 py-3 font-medium text-right text-violet-300">Creator Pro</th>
                <th className="px-5 py-3 font-medium text-right">Studio Team</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B1B2B]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-3.5 text-[#D8D8EC]">{row.feature}</td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-[#A5A5C2] tabular-nums">
                    {row.free}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-medium text-white tabular-nums">
                    {row.pro}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-[#A5A5C2] tabular-nums">
                    {row.team}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Transparent Upgrade Modal */}
      {selectedPlan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPlan(null);
          }}
        >
          <div className="w-full max-w-md rounded-xl border border-[#2C2C46] bg-[#11111D] p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Info className="h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
                <h3 id="upgrade-dialog-title" className="font-display text-lg font-bold text-white">
                  {selectedPlan.name} Backend Guide
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close upgrade dialog"
                onClick={() => setSelectedPlan(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9A9AB5] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-xs font-medium text-violet-300 tabular-nums">
              {selectedPlan.name} ·{' '}
              {formatPlanPrice(
                billing === 'annual' ? selectedPlan.annualPrice : selectedPlan.monthlyPrice
              )}{' '}
              {billing === 'annual' && selectedPlan.annualPrice < selectedPlan.monthlyPrice
                ? 'USD / month, billed annually'
                : 'USD / month'}
            </p>

            <p className="mt-3 text-sm leading-relaxed text-[#C4C4DC]">
              {PAYMENTS_CONNECTED
                ? 'Redirecting to checkout...'
                : 'No payment provider is connected in this static GitHub Pages build, so you will not be charged and no card details are collected.'}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#9494B0]">
              To enable paid subscriptions or live Gemini AI generation later, run a secure backend endpoint (Cloudflare Worker, Vercel Function, or Express API) holding your{' '}
              <span className="font-mono text-violet-300">STRIPE_SECRET_KEY</span> and{' '}
              <span className="font-mono text-violet-300">GEMINI_API_KEY</span> server-side.
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedPlan(null);
                  onOpenAiGuide();
                }}
                className="min-h-[40px] rounded-lg border border-[#2D2D48] px-3.5 text-xs font-semibold text-[#D8D8EC] hover:text-white cursor-pointer"
              >
                AI Proxy Setup
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="min-h-[40px] rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 text-xs font-semibold text-white cursor-pointer hover:from-violet-500 hover:to-blue-500"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
