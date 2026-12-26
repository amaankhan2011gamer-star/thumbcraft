import type { ThumbnailStyle, UsageBucket, UserRole, UserStatus } from '../types';

/**
 * SAMPLE DESIGN DATA ONLY — NOT REAL ANALYTICS OR REAL USER RECORDS.
 *
 * Used strictly inside the frontend-only Admin Dashboard UI preview so reviewers
 * can inspect layout, charts, tables, and responsive behavior on GitHub Pages
 * without pretending a static site has a live database or real subscribers.
 */
export const SAMPLE_DATA_DISCLAIMER =
  'Sample UI data only — not real users, real analytics, or live subscriptions.';

export interface SampleOverviewMetrics {
  totalUsers: number;
  thumbnailsGenerated: number;
  activeSubscriptions: number;
  monthlyGrowthLabel: string;
  generationTrendLabel: string;
  subscriptionNote: string;
}

export interface SampleActivityItem {
  id: string;
  actor: string;
  action: string;
  style: ThumbnailStyle | 'Account' | 'Billing';
  status: 'success' | 'failed' | 'info';
  timestampLabel: string;
}

export interface SampleUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  plan: 'Free' | 'Pro' | 'Team';
  thumbnails: number;
  joinedLabel: string;
}

export const SAMPLE_OVERVIEW_METRICS: SampleOverviewMetrics = {
  totalUsers: 1280,
  thumbnailsGenerated: 9420,
  activeSubscriptions: 214,
  monthlyGrowthLabel: 'Sample trend · +8.4% MoM',
  generationTrendLabel: 'Sample trend · 96.2% success',
  subscriptionNote: 'Sample layout only · No payment processing',
};

export const SAMPLE_DAILY_USAGE: UsageBucket[] = [
  { key: 'd1', label: 'Dec 12', total: 240, success: 231, failed: 9 },
  { key: 'd2', label: 'Dec 13', total: 285, success: 274, failed: 11 },
  { key: 'd3', label: 'Dec 14', total: 210, success: 204, failed: 6 },
  { key: 'd4', label: 'Dec 15', total: 320, success: 309, failed: 11 },
  { key: 'd5', label: 'Dec 16', total: 356, success: 342, failed: 14 },
  { key: 'd6', label: 'Dec 17', total: 298, success: 287, failed: 11 },
  { key: 'd7', label: 'Dec 18', total: 340, success: 328, failed: 12 },
  { key: 'd8', label: 'Dec 19', total: 392, success: 379, failed: 13 },
  { key: 'd9', label: 'Dec 20', total: 315, success: 304, failed: 11 },
  { key: 'd10', label: 'Dec 21', total: 374, success: 360, failed: 14 },
  { key: 'd11', label: 'Dec 22', total: 410, success: 395, failed: 15 },
  { key: 'd12', label: 'Dec 23', total: 386, success: 371, failed: 15 },
  { key: 'd13', label: 'Dec 24', total: 348, success: 336, failed: 12 },
  { key: 'd14', label: 'Dec 25', total: 432, success: 418, failed: 14 },
];

export const SAMPLE_MONTHLY_USAGE: UsageBucket[] = [
  { key: 'm1', label: 'Jul', total: 1180, success: 1126, failed: 54 },
  { key: 'm2', label: 'Aug', total: 1410, success: 1352, failed: 58 },
  { key: 'm3', label: 'Sep', total: 1560, success: 1499, failed: 61 },
  { key: 'm4', label: 'Oct', total: 1690, success: 1624, failed: 66 },
  { key: 'm5', label: 'Nov', total: 1740, success: 1676, failed: 64 },
  { key: 'm6', label: 'Dec', total: 1840, success: 1775, failed: 65 },
];

export const SAMPLE_POPULAR_STYLES: Array<{
  style: ThumbnailStyle;
  count: number;
  sharePct: number;
}> = [
  { style: 'Gaming', count: 2920, sharePct: 31 },
  { style: 'Technology', count: 2167, sharePct: 23 },
  { style: 'Football', count: 1413, sharePct: 15 },
  { style: 'Vlogs', count: 1225, sharePct: 13 },
  { style: 'Education', count: 1036, sharePct: 11 },
  { style: 'Entertainment', count: 659, sharePct: 7 },
];

export const SAMPLE_RECENT_ACTIVITY: SampleActivityItem[] = [
  {
    id: 'sample_act_1',
    actor: 'Example Creator 01',
    action: 'Generated 3 concept layouts for 16:9 canvas',
    style: 'Gaming',
    status: 'success',
    timestampLabel: 'Sample · 4m ago',
  },
  {
    id: 'sample_act_2',
    actor: 'Example Creator 02',
    action: 'Exported 1280×720 PNG thumbnail',
    style: 'Technology',
    status: 'success',
    timestampLabel: 'Sample · 18m ago',
  },
  {
    id: 'sample_act_3',
    actor: 'Example Creator 03',
    action: 'External proxy request timed out (fallback used)',
    style: 'Football',
    status: 'failed',
    timestampLabel: 'Sample · 41m ago',
  },
  {
    id: 'sample_act_4',
    actor: 'Example Creator 04',
    action: 'Previewed Pro plan comparison',
    style: 'Billing',
    status: 'info',
    timestampLabel: 'Sample · 1h ago',
  },
  {
    id: 'sample_act_5',
    actor: 'Example Creator 05',
    action: 'Created starter layout from studio template',
    style: 'Vlogs',
    status: 'success',
    timestampLabel: 'Sample · 2h ago',
  },
  {
    id: 'sample_act_6',
    actor: 'Example Creator 06',
    action: 'New account row (UI preview placeholder)',
    style: 'Account',
    status: 'info',
    timestampLabel: 'Sample · 3h ago',
  },
];

export const SAMPLE_DIRECTORY_USERS: SampleUserRow[] = [
  {
    id: 'sample_u_1',
    name: 'Example Creator 01',
    email: 'creator01@example.com',
    role: 'user',
    status: 'active',
    plan: 'Pro',
    thumbnails: 142,
    joinedLabel: 'Sample · Oct 2026',
  },
  {
    id: 'sample_u_2',
    name: 'Example Creator 02',
    email: 'creator02@example.com',
    role: 'user',
    status: 'active',
    plan: 'Team',
    thumbnails: 318,
    joinedLabel: 'Sample · Sep 2026',
  },
  {
    id: 'sample_u_3',
    name: 'Example Creator 03',
    email: 'creator03@example.com',
    role: 'user',
    status: 'active',
    plan: 'Free',
    thumbnails: 14,
    joinedLabel: 'Sample · Nov 2026',
  },
  {
    id: 'sample_u_4',
    name: 'Example Creator 04',
    email: 'creator04@example.com',
    role: 'user',
    status: 'suspended',
    plan: 'Free',
    thumbnails: 9,
    joinedLabel: 'Sample · Aug 2026',
  },
  {
    id: 'sample_u_5',
    name: 'Example Creator 05',
    email: 'creator05@example.com',
    role: 'user',
    status: 'active',
    plan: 'Pro',
    thumbnails: 96,
    joinedLabel: 'Sample · Dec 2026',
  },
  {
    id: 'sample_u_6',
    name: 'Example Admin (Preview)',
    email: 'admin-preview@example.com',
    role: 'admin',
    status: 'active',
    plan: 'Team',
    thumbnails: 44,
    joinedLabel: 'Sample · Jul 2026',
  },
];
