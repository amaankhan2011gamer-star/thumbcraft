export interface PricingPlan {
  id: 'free' | 'pro' | 'team';
  name: string;
  audience: string;
  monthlyPrice: number;
  annualPrice: number;
  conceptsPerMonth: number | 'Unlimited';
  exportsPerMonth: number | 'Unlimited';
  maxResolution: string;
  projectsLimit: string;
  highlights: string[];
  ctaLabel: string;
  featured?: boolean;
}

// Keep false until you connect a real backend payment provider (e.g., Stripe Checkout + webhook).
export const PAYMENTS_CONNECTED = false;

export function formatPlanPrice(price: number): string {
  return Number.isInteger(price) ? `$${price}` : `$${price.toFixed(2)}`;
}

export const FREE_TIER_LIMITS = {
  conceptsPerMonth: 15,
  exportsPerMonth: 25,
};

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    audience: 'Static GitHub Pages studio',
    monthlyPrice: 0,
    annualPrice: 0,
    conceptsPerMonth: FREE_TIER_LIMITS.conceptsPerMonth,
    exportsPerMonth: FREE_TIER_LIMITS.exportsPerMonth,
    maxResolution: '1280×720 HD',
    projectsLimit: 'Browser localStorage',
    highlights: [
      'Smart client-side concept blueprints (no API key)',
      'Full layered canvas editor & custom photo uploads',
      'All 6 creator styles & bundled studio backgrounds',
      'PNG/JPG exports & browser project saving',
    ],
    ctaLabel: 'Start Designing',
  },
  {
    id: 'pro',
    name: 'Creator Pro',
    audience: 'For active YouTube channels',
    monthlyPrice: 2.99,
    annualPrice: 2.99,
    conceptsPerMonth: 'Unlimited',
    exportsPerMonth: 'Unlimited',
    maxResolution: '4K Export Ready',
    projectsLimit: 'Cloud sync (backend required)',
    featured: true,
    highlights: [
      'Unlimited live LLM concepts via secure proxy',
      'Unlimited watermark-free PNG/JPG exports',
      'Optional AI raster background generation',
      'Brand font kits & saved preset library',
    ],
    ctaLabel: 'View Pro Setup',
  },
  {
    id: 'team',
    name: 'Studio Team',
    audience: 'For agencies & multi-channel teams',
    monthlyPrice: 49,
    annualPrice: 39,
    conceptsPerMonth: 'Unlimited',
    exportsPerMonth: 'Unlimited',
    maxResolution: '4K Export Ready',
    projectsLimit: '5 seats & shared folders',
    highlights: [
      'Everything in Creator Pro for 5 editors',
      'Shared channel templates & approval folders',
      'Dedicated proxy quota & priority support',
      'Ready for SSO & invoicing integration',
    ],
    ctaLabel: 'View Team Setup',
  },
];

export const COMPARISON_ROWS: Array<{
  feature: string;
  free: string;
  pro: string;
  team: string;
}> = [
  { feature: 'Concept blueprint generator', free: '15 / mo local', pro: 'Unlimited', team: 'Unlimited' },
  { feature: 'PNG & JPG exports', free: '25 / mo local', pro: 'Unlimited', team: 'Unlimited' },
  { feature: 'Aspect ratios', free: '16:9 · 1:1 · 9:16', pro: '16:9 · 1:1 · 9:16', team: '16:9 · 1:1 · 9:16' },
  { feature: 'Layered canvas editor', free: 'Included', pro: 'Included', team: 'Included' },
  { feature: 'Custom image upload', free: 'Up to 6 MB', pro: 'Up to 10 MB', team: 'Up to 10 MB' },
  { feature: 'Saved browser projects', free: 'Included', pro: 'Included', team: 'Included' },
  { feature: 'Team seats', free: '1 seat', pro: '1 seat', team: '5 seats' },
  { feature: 'Billing status', free: 'No card needed', pro: 'Stripe-ready', team: 'Stripe-ready' },
];
