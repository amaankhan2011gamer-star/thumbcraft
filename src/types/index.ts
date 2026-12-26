export type ThumbnailStyle =
  | 'Gaming'
  | 'Football'
  | 'Technology'
  | 'Education'
  | 'Vlogs'
  | 'Entertainment';

export type AspectRatio = '16:9' | '1:1' | '9:16';

export type AppView =
  | 'create'
  | 'editor'
  | 'projects'
  | 'pricing'
  | 'admin'
  | 'login'
  | 'contact'
  | 'privacy';

export type EditorFont =
  | 'Bricolage Grotesque'
  | 'Oswald'
  | 'Anton'
  | 'Plus Jakarta Sans'
  | 'Playfair Display'
  | 'JetBrains Mono';

export type ShapeKind = 'rect' | 'pill' | 'circle' | 'arrow' | 'gradient-band';

export interface TextLayer {
  id: string;
  kind: 'text';
  text: string;
  x: number; // normalized 0..1 relative to canvas width
  y: number; // normalized 0..1 relative to canvas height
  fontFamily: EditorFont;
  fontSize: number; // pixels at 1280px reference width
  color: string;
  strokeColor: string;
  strokeWidth: number;
  shadow: boolean;
  align: 'left' | 'center' | 'right';
  bold: boolean;
  italic: boolean;
  uppercase: boolean;
  rotation: number; // degrees
  bgFill: string; // empty string = none
}

export interface ShapeLayer {
  id: string;
  kind: 'shape';
  shapeType: ShapeKind;
  x: number; // normalized center X
  y: number; // normalized center Y
  w: number; // normalized width
  h: number; // normalized height
  color: string;
  opacity: number; // 0..1
  borderColor: string;
  borderWidth: number;
  rotation: number; // degrees
  radius: number; // px corner radius
}

export type CanvasLayer = TextLayer | ShapeLayer;

export interface ThumbnailAdjustments {
  brightness: number; // 40..160
  contrast: number; // 40..160
  saturation: number; // 0..200
  blur: number; // 0..12
  vignette: number; // 0..90
  flipX: boolean;
  flipY: boolean;
}

export interface ThumbnailProject {
  id: string;
  title: string;
  style: ThumbnailStyle;
  aspectRatio: AspectRatio;
  backgroundUrl: string; // Vite-bundled asset URL or uploaded data URL (empty for solid/gradient)
  backgroundMode: 'image' | 'solid' | 'gradient';
  backgroundColor: string;
  gradientEndColor: string;
  gradientAngle: number;
  adjustments: ThumbnailAdjustments;
  layers: CanvasLayer[];
  updatedAt: number;
  previewDataUrl?: string;
}

export interface ConceptVariation {
  id: string;
  title: string;
  headline: string;
  subline: string;
  badgeText: string;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  accentColor: string;
  compositionNote: string;
  visualPrompt: string;
  layoutPreset: 'split-left' | 'center-impact' | 'editorial-lower';
}

export interface UsageState {
  monthKey: string;
  conceptsUsed: number;
  exportsUsed: number;
  planId: 'free' | 'pro' | 'team';
}

export interface OptionalAiEndpointConfig {
  endpointUrl: string; // Optional user-hosted HTTPS proxy (never an API key)
}

export interface GenerationHistoryEntry {
  id: string;
  prompt: string;
  style: ThumbnailStyle;
  aspectRatio: AspectRatio;
  status: 'success' | 'failed';
  source: 'local' | 'proxy' | 'export';
  createdAt: number;
}

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  lastLoginAt?: string;
}

export interface BackendHealth {
  ok: boolean;
  setupRequired: boolean;
  authConfigured: boolean;
  aiConfigured: boolean;
}

export interface UsageBucket {
  label: string;
  key: string;
  total: number;
  success: number;
  failed: number;
}

export interface StyleStat {
  style: ThumbnailStyle | string;
  count: number;
  sharePct: number;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  lastLoginAt?: string;
  generationCount: number;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  adminCount: number;
  totalGenerations: number;
  successfulGenerations: number;
  failedGenerations: number;
  successRate: number;
  daily: UsageBucket[];
  weekly: UsageBucket[];
  monthly: UsageBucket[];
  popularStyles: StyleStat[];
  recentRegistrations: AdminUserRecord[];
  contactCount: number;
}
