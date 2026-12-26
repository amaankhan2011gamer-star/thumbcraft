export type ThumbnailStyle =
  | 'Gaming'
  | 'Football'
  | 'Technology'
  | 'Education'
  | 'Vlogs'
  | 'Entertainment';

export type AspectRatio = '16:9' | '1:1' | '9:16';

export type AppView = 'create' | 'editor' | 'projects' | 'pricing';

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
