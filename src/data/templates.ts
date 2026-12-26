import gamingImg from '../assets/images/gaming.jpg';
import footballImg from '../assets/images/football.jpg';
import technologyImg from '../assets/images/technology.jpg';
import educationImg from '../assets/images/education.jpg';
import vlogsImg from '../assets/images/vlogs.jpg';
import entertainmentImg from '../assets/images/entertainment.jpg';
import type {
  AspectRatio,
  ConceptVariation,
  ThumbnailAdjustments,
  ThumbnailProject,
  ThumbnailStyle,
} from '../types';

export interface StudioTemplate {
  id: string;
  style: ThumbnailStyle;
  title: string;
  subtitle: string;
  headline: string;
  subline: string;
  badgeText: string;
  imageUrl: string;
  assetFileName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
}

export const ALL_STYLES: ThumbnailStyle[] = [
  'Gaming',
  'Football',
  'Technology',
  'Education',
  'Vlogs',
  'Entertainment',
];

export const DEFAULT_ADJUSTMENTS: ThumbnailAdjustments = {
  brightness: 102,
  contrast: 108,
  saturation: 110,
  blur: 0,
  vignette: 32,
  flipX: false,
  flipY: false,
};

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl_gaming',
    style: 'Gaming',
    title: 'Esports Arena Clutch',
    subtitle: 'High-contrast violet & sapphire arena setup',
    headline: '1 VS 5 CLUTCH',
    subline: 'INSANE FINAL ROUND',
    badgeText: 'LIVE MATCH',
    imageUrl: gamingImg,
    assetFileName: 'gaming.jpg',
    primaryColor: '#7C3AED',
    secondaryColor: '#2563EB',
    accentColor: '#C4B5FD',
    textColor: '#FFFFFF',
  },
  {
    id: 'tpl_football',
    style: 'Football',
    title: 'Floodlight Match Night',
    subtitle: 'Low-angle wet pitch drama under stadium lights',
    headline: 'LAST MINUTE GOAL',
    subline: 'MATCHDAY HIGHLIGHTS',
    badgeText: '90+5 MIN',
    imageUrl: footballImg,
    assetFileName: 'football.jpg',
    primaryColor: '#2563EB',
    secondaryColor: '#4F46E5',
    accentColor: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    id: 'tpl_technology',
    style: 'Technology',
    title: 'Minimal Hardware Review',
    subtitle: 'Dark obsidian studio with titanium rim light',
    headline: 'WORTH $1,299?',
    subline: 'HONEST 30-DAY REVIEW',
    badgeText: 'TECH TEST',
    imageUrl: technologyImg,
    assetFileName: 'technology.jpg',
    primaryColor: '#4F46E5',
    secondaryColor: '#0EA5E9',
    accentColor: '#A5B4FC',
    textColor: '#FFFFFF',
  },
  {
    id: 'tpl_education',
    style: 'Education',
    title: 'Optics & Deep Dive',
    subtitle: 'Moody study library with crisp prism refraction',
    headline: 'WHY TIME BENDS',
    subline: 'EXPLAINED IN 8 MIN',
    badgeText: 'PHYSICS',
    imageUrl: educationImg,
    assetFileName: 'education.jpg',
    primaryColor: '#7C3AED',
    secondaryColor: '#3B82F6',
    accentColor: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    id: 'tpl_vlogs',
    style: 'Vlogs',
    title: 'Twilight City Rooftop',
    subtitle: '35mm golden-indigo skyline dusk atmosphere',
    headline: '48 HRS IN TOKYO',
    subline: 'NO PLAN, JUST VIBES',
    badgeText: 'TRAVEL VLOG',
    imageUrl: vlogsImg,
    assetFileName: 'vlogs.jpg',
    primaryColor: '#6D28D9',
    secondaryColor: '#2563EB',
    accentColor: '#FDE047',
    textColor: '#FFFFFF',
  },
  {
    id: 'tpl_entertainment',
    style: 'Entertainment',
    title: 'Spotlight Arena Show',
    subtitle: 'Converging violet & blue volumetric stage beams',
    headline: 'BIGGEST SHOW YET',
    subline: 'BEHIND THE SCENES',
    badgeText: 'BACKSTAGE',
    imageUrl: entertainmentImg,
    assetFileName: 'entertainment.jpg',
    primaryColor: '#9333EA',
    secondaryColor: '#2563EB',
    accentColor: '#C4B5FD',
    textColor: '#FFFFFF',
  },
];

export function getTemplateByStyle(style: ThumbnailStyle): StudioTemplate {
  return STUDIO_TEMPLATES.find((t) => t.style === style) ?? STUDIO_TEMPLATES[0];
}

export function resolveLegacyBackgroundUrl(url: string, style: ThumbnailStyle): string {
  if (!url) return '';
  // Preserve uploaded data URLs and HTTPS URLs directly
  if (url.startsWith('data:') || /^https?:\/\//i.test(url)) return url;
  // Migrate older root-relative template paths safely to current Vite-bundled asset URLs
  if (url.includes('/src/assets/images/')) {
    return getTemplateByStyle(style).imageUrl;
  }
  return url;
}

export function createProjectFromTemplate(
  template: StudioTemplate,
  aspectRatio: AspectRatio = '16:9'
): ThumbnailProject {
  const isVertical = aspectRatio === '9:16';
  const isSquare = aspectRatio === '1:1';
  const now = Date.now();
  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: template.title,
    style: template.style,
    aspectRatio,
    backgroundUrl: template.imageUrl,
    backgroundMode: 'image',
    backgroundColor: '#0E0E1A',
    gradientEndColor: '#1E1B4B',
    gradientAngle: 135,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    updatedAt: now,
    layers: [
      {
        id: `sh_scrim_${now}`,
        kind: 'shape',
        shapeType: 'gradient-band',
        x: isVertical ? 0.5 : 0.34,
        y: isVertical ? 0.72 : 0.5,
        w: isVertical ? 1.0 : 0.72,
        h: isVertical ? 0.62 : 1.0,
        color: '#07070D',
        opacity: 0.78,
        borderColor: 'transparent',
        borderWidth: 0,
        rotation: 0,
        radius: 0,
      },
      {
        id: `sh_bar_${now}`,
        kind: 'shape',
        shapeType: 'pill',
        x: isVertical ? 0.5 : 0.22,
        y: isVertical ? 0.61 : isSquare ? 0.26 : 0.27,
        w: isVertical ? 0.44 : 0.24,
        h: isVertical ? 0.045 : 0.085,
        color: template.primaryColor,
        opacity: 0.96,
        borderColor: template.accentColor,
        borderWidth: 0,
        rotation: 0,
        radius: 999,
      },
      {
        id: `tx_badge_${now}`,
        kind: 'text',
        text: template.badgeText,
        x: isVertical ? 0.5 : 0.22,
        y: isVertical ? 0.61 : isSquare ? 0.26 : 0.27,
        fontFamily: 'JetBrains Mono',
        fontSize: 26,
        color: '#FFFFFF',
        strokeColor: '#000000',
        strokeWidth: 0,
        shadow: false,
        align: 'center',
        bold: true,
        italic: false,
        uppercase: true,
        rotation: 0,
        bgFill: '',
      },
      {
        id: `tx_head_${now}`,
        kind: 'text',
        text: template.headline,
        x: isVertical ? 0.5 : 0.08,
        y: isVertical ? 0.71 : isSquare ? 0.48 : 0.5,
        fontFamily: 'Anton',
        fontSize: isVertical ? 104 : isSquare ? 102 : 112,
        color: template.textColor,
        strokeColor: '#09090F',
        strokeWidth: 10,
        shadow: true,
        align: isVertical ? 'center' : 'left',
        bold: true,
        italic: false,
        uppercase: true,
        rotation: -1.5,
        bgFill: '',
      },
      {
        id: `tx_sub_${now}`,
        kind: 'text',
        text: template.subline,
        x: isVertical ? 0.5 : 0.085,
        y: isVertical ? 0.81 : isSquare ? 0.67 : 0.71,
        fontFamily: 'Bricolage Grotesque',
        fontSize: 40,
        color: template.accentColor,
        strokeColor: '#09090F',
        strokeWidth: 5,
        shadow: true,
        align: isVertical ? 'center' : 'left',
        bold: true,
        italic: false,
        uppercase: true,
        rotation: 0,
        bgFill: '',
      },
    ],
  };
}

export function createProjectFromConcept(
  concept: ConceptVariation,
  style: ThumbnailStyle,
  aspectRatio: AspectRatio,
  customBackgroundUrl?: string
): ThumbnailProject {
  const tpl = getTemplateByStyle(style);
  const bgUrl = customBackgroundUrl || tpl.imageUrl;
  const now = Date.now();
  const isVertical = aspectRatio === '9:16';
  const isCenter = concept.layoutPreset === 'center-impact' || isVertical;
  const isLower = concept.layoutPreset === 'editorial-lower' && !isVertical;

  const layers: ThumbnailProject['layers'] = [
    {
      id: `sh_scrim_${now}`,
      kind: 'shape',
      shapeType: 'gradient-band',
      x: isCenter ? 0.5 : 0.36,
      y: isLower || isVertical ? 0.74 : 0.5,
      w: isCenter || isLower ? 1.0 : 0.74,
      h: isLower || isVertical ? 0.62 : 1.0,
      color: '#06060C',
      opacity: isCenter ? 0.66 : 0.8,
      borderColor: 'transparent',
      borderWidth: 0,
      rotation: 0,
      radius: 0,
    },
  ];

  if (concept.badgeText.trim()) {
    layers.push(
      {
        id: `sh_badge_${now}`,
        kind: 'shape',
        shapeType: 'pill',
        x: isCenter ? 0.5 : 0.2,
        y: isVertical ? 0.61 : isLower ? 0.58 : 0.27,
        w: isVertical ? 0.44 : 0.24,
        h: isVertical ? 0.044 : 0.082,
        color: concept.primaryColor,
        opacity: 0.96,
        borderColor: concept.secondaryColor,
        borderWidth: 0,
        rotation: 0,
        radius: 999,
      },
      {
        id: `tx_badge_${now}`,
        kind: 'text',
        text: concept.badgeText,
        x: isCenter ? 0.5 : 0.2,
        y: isVertical ? 0.61 : isLower ? 0.58 : 0.27,
        fontFamily: 'JetBrains Mono',
        fontSize: 25,
        color: '#FFFFFF',
        strokeColor: '#000000',
        strokeWidth: 0,
        shadow: false,
        align: 'center',
        bold: true,
        italic: false,
        uppercase: true,
        rotation: 0,
        bgFill: '',
      }
    );
  }

  layers.push({
    id: `tx_head_${now}`,
    kind: 'text',
    text: concept.headline,
    x: isCenter ? 0.5 : 0.08,
    y: isVertical ? 0.72 : isLower ? 0.72 : 0.5,
    fontFamily: isCenter ? 'Bricolage Grotesque' : 'Anton',
    fontSize: isVertical ? 96 : isCenter ? 112 : 108,
    color: concept.textColor,
    strokeColor: '#09090F',
    strokeWidth: 10,
    shadow: true,
    align: isCenter ? 'center' : 'left',
    bold: true,
    italic: false,
    uppercase: true,
    rotation: isCenter ? 0 : -1.5,
    bgFill: '',
  });

  if (concept.subline.trim()) {
    layers.push({
      id: `tx_sub_${now}`,
      kind: 'text',
      text: concept.subline,
      x: isCenter ? 0.5 : 0.085,
      y: isVertical ? 0.82 : isLower ? 0.85 : 0.72,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 38,
      color: concept.accentColor,
      strokeColor: '#09090F',
      strokeWidth: 5,
      shadow: true,
      align: isCenter ? 'center' : 'left',
      bold: true,
      italic: false,
      uppercase: true,
      rotation: 0,
      bgFill: '',
    });
  }

  return {
    id: `proj_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: concept.title,
    style,
    aspectRatio,
    backgroundUrl: bgUrl,
    backgroundMode: 'image',
    backgroundColor: '#0E0E1A',
    gradientEndColor: concept.secondaryColor,
    gradientAngle: 135,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    layers,
    updatedAt: now,
  };
}
