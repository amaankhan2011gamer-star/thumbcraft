import type { AspectRatio, ConceptVariation, ThumbnailStyle } from '../types';

interface StylePalette {
  primary: string;
  secondary: string;
  accent: string;
  altPrimary: string;
  altSecondary: string;
  altAccent: string;
  thirdPrimary: string;
  thirdSecondary: string;
  thirdAccent: string;
  moodCue: string;
  defaultBadge: string;
}

const STYLE_PALETTES: Record<ThumbnailStyle, StylePalette> = {
  Gaming: {
    primary: '#7C3AED',
    secondary: '#2563EB',
    accent: '#C4B5FD',
    altPrimary: '#4F46E5',
    altSecondary: '#06B6D4',
    altAccent: '#93C5FD',
    thirdPrimary: '#9333EA',
    thirdSecondary: '#1D4ED8',
    thirdAccent: '#FDE047',
    moodCue: 'rim-lit esports arena contrast with crisp depth separation',
    defaultBadge: 'GAMEPLAY',
  },
  Football: {
    primary: '#2563EB',
    secondary: '#4338CA',
    accent: '#60A5FA',
    altPrimary: '#1D4ED8',
    altSecondary: '#0EA5E9',
    altAccent: '#BAE6FD',
    thirdPrimary: '#4F46E5',
    thirdSecondary: '#7C3AED',
    thirdAccent: '#FDE047',
    moodCue: 'stadium floodlight flare, wet turf reflections, sharp motion blur',
    defaultBadge: 'MATCHDAY',
  },
  Technology: {
    primary: '#4F46E5',
    secondary: '#0EA5E9',
    accent: '#A5B4FC',
    altPrimary: '#2563EB',
    altSecondary: '#6D28D9',
    altAccent: '#67E8F9',
    thirdPrimary: '#334155',
    thirdSecondary: '#4F46E5',
    thirdAccent: '#E2E8F0',
    moodCue: 'clean obsidian studio tabletop with crisp metallic rim highlights',
    defaultBadge: 'DEEP REVIEW',
  },
  Education: {
    primary: '#7C3AED',
    secondary: '#3B82F6',
    accent: '#93C5FD',
    altPrimary: '#4338CA',
    altSecondary: '#2563EB',
    altAccent: '#DDD6FE',
    thirdPrimary: '#1E3A8A',
    thirdSecondary: '#6D28D9',
    thirdAccent: '#FDE68A',
    moodCue: 'structured visual clarity with focal subject separated from muted backdrop',
    defaultBadge: 'EXPLAINED',
  },
  Vlogs: {
    primary: '#6D28D9',
    secondary: '#2563EB',
    accent: '#FDE047',
    altPrimary: '#4F46E5',
    altSecondary: '#EC4899',
    altAccent: '#FBCFE8',
    thirdPrimary: '#1D4ED8',
    thirdSecondary: '#7C3AED',
    thirdAccent: '#FFFFFF',
    moodCue: 'warm dusk 35mm depth with strong foreground-to-skyline separation',
    defaultBadge: 'NEW VLOG',
  },
  Entertainment: {
    primary: '#9333EA',
    secondary: '#2563EB',
    accent: '#C4B5FD',
    altPrimary: '#7C3AED',
    altSecondary: '#0EA5E9',
    altAccent: '#FDE047',
    thirdPrimary: '#4F46E5',
    thirdSecondary: '#9333EA',
    thirdAccent: '#FFFFFF',
    moodCue: 'dramatic spotlight beams converging on a bold center subject',
    defaultBadge: 'FEATURED',
  },
};

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'with', 'about',
  'my', 'your', 'this', 'that', 'is', 'are', 'was', 'were', 'from', 'how', 'make',
  'video', 'youtube', 'thumbnail', 'showing', 'into', 'over', 'under', 'at', 'by',
]);

function extractKeyPhrases(prompt: string): {
  keywords: string[];
  moneyToken: string | null;
  numberToken: string | null;
  isComparison: boolean;
  isReview: boolean;
  isChallenge: boolean;
  isHowTo: boolean;
} {
  const cleaned = prompt.trim();
  const moneyMatch = cleaned.match(/\$[\d,]+(?:\.\d+)?|\b\d+(?:k|m|b)?\s?(?:usd|dollars|bucks)\b/i);
  const numberMatch = cleaned.match(/\b\d+(?:\s?(?:hrs?|hours?|days?|mins?|minutes?|fps|x|vs))\b/i);
  const isComparison = /\b(vs\.?|versus|compared|better|worse|cheap.*expensive)\b/i.test(cleaned);
  const isReview = /\b(review|worth|test|honest|unbox|tier|rank)\b/i.test(cleaned);
  const isChallenge = /\b(challenge|survive|without|built|build|only|zero|first|last|24h|48h|100)\b/i.test(cleaned);
  const isHowTo = /\b(how to|guide|tutorial|explained|secret|why|learn|tips|fix|stop)\b/i.test(cleaned);

  const tokens = cleaned
    .replace(/[^\w\s$'-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t.toLowerCase()));

  const unique: string[] = [];
  for (const token of tokens) {
    if (!unique.some((u) => u.toLowerCase() === token.toLowerCase())) {
      unique.push(token);
    }
    if (unique.length >= 6) break;
  }

  return {
    keywords: unique.length > 0 ? unique : ['YOUR', 'TOPIC'],
    moneyToken: moneyMatch ? moneyMatch[0].toUpperCase() : null,
    numberToken: numberMatch ? numberMatch[0].toUpperCase() : null,
    isComparison,
    isReview,
    isChallenge,
    isHowTo,
  };
}

function clampHeadline(text: string, maxChars = 22): string {
  const upper = text.replace(/\s+/g, ' ').trim().toUpperCase();
  if (upper.length <= maxChars) return upper;
  const words = upper.split(' ');
  let out = '';
  for (const w of words) {
    const candidate = out ? `${out} ${w}` : w;
    if (candidate.length <= maxChars) {
      out = candidate;
    } else {
      break;
    }
  }
  return out || upper.slice(0, maxChars).trim();
}

export function generateLocalConcepts(
  prompt: string,
  style: ThumbnailStyle,
  aspectRatio: AspectRatio
): ConceptVariation[] {
  const p = STYLE_PALETTES[style];
  const info = extractKeyPhrases(prompt);
  const shortSubject = info.keywords.slice(0, 2).join(' ').toUpperCase();
  const focusWord = (info.keywords[0] ?? style).toUpperCase();
  const secondWord = (info.keywords[1] ?? '').toUpperCase();
  const ratioNote =
    aspectRatio === '9:16'
      ? 'Keep headline inside the lower-middle safe zone so Shorts UI never covers the text.'
      : aspectRatio === '1:1'
        ? 'Center your focal subject so crops read cleanly in feed cards and playlists.'
        : 'Keep text on the left third and leave the right half open for your main visual subject.';

  // Concept 1: Split-Left High-Contrast Hook
  let headline1 = clampHeadline(shortSubject);
  let subline1 = `${style.toUpperCase()} BREAKDOWN`;
  let badge1 = p.defaultBadge;
  if (info.isReview && info.moneyToken) {
    headline1 = clampHeadline(`WORTH ${info.moneyToken}?`);
    subline1 = `${shortSubject} TEST`;
    badge1 = 'HONEST REVIEW';
  } else if (info.isComparison) {
    headline1 = clampHeadline(`${focusWord} VS ${secondWord || 'PRO'}`);
    subline1 = 'WHICH WINS?';
    badge1 = 'FACE-OFF';
  } else if (info.moneyToken) {
    headline1 = clampHeadline(`${info.moneyToken} ${focusWord}`);
    subline1 = 'REAL RESULTS';
    badge1 = 'BUDGET TEST';
  } else if (info.numberToken) {
    headline1 = clampHeadline(`${info.numberToken} ${focusWord}`);
    subline1 = 'WATCH THIS';
    badge1 = 'CHALLENGE';
  }

  // Concept 2: Center Impact Minimalist
  const headline2 = info.isHowTo
    ? clampHeadline(`THE ${focusWord} SECRET`)
    : info.isChallenge
      ? clampHeadline(`I TRIED ${focusWord}`)
      : info.isReview
        ? clampHeadline(`DON'T BUY YET`)
        : clampHeadline(`NO ONE EXPECTS THIS`);
  const subline2 = clampHeadline(info.keywords.slice(0, 3).join(' '), 26);
  const badge2 = info.isHowTo ? 'EXPLAINED' : 'MUST WATCH';

  // Concept 3: Editorial Lower Third Storytelling
  const headline3 = info.moneyToken
    ? clampHeadline(`${shortSubject} FOR ${info.moneyToken}`)
    : info.isComparison
      ? clampHeadline(`REAL WINNER REVEALED`)
      : clampHeadline(`HOW ${focusWord} CHANGED`);
  const subline3 = info.numberToken
    ? `${info.numberToken} · FULL STORY`
    : `${style.toUpperCase()} · FULL STORY`;
  const badge3 = info.isChallenge ? 'EXPERIMENT' : 'DEEP DIVE';

  const cleanPrompt = prompt.trim();

  return [
    {
      id: `local_c1_${Date.now()}`,
      title: 'Split-Left Hook',
      headline: headline1,
      subline: subline1,
      badgeText: badge1,
      primaryColor: p.primary,
      secondaryColor: p.secondary,
      textColor: '#FFFFFF',
      accentColor: p.accent,
      compositionNote: `Bold left-aligned typography over a dark scrim paired with strong contrast on the subject. ${ratioNote}`,
      visualPrompt: `YouTube thumbnail backdrop for "${cleanPrompt}", ${style} aesthetic, ${p.moodCue}, generous negative space on the left side for headline text, sharp 16:9 framing, no embedded text.`,
      layoutPreset: 'split-left',
    },
    {
      id: `local_c2_${Date.now() + 1}`,
      title: 'Center Impact',
      headline: headline2,
      subline: subline2,
      badgeText: badge2,
      primaryColor: p.altPrimary,
      secondaryColor: p.altSecondary,
      textColor: '#FFFFFF',
      accentColor: p.altAccent,
      compositionNote: `High-energy centered headline designed for instant mobile feed readability. Use a subtle vignette to pull eyes straight to the center.`,
      visualPrompt: `High-impact centered composition for "${cleanPrompt}", ${style} style, dramatic rim lighting in violet and electric blue, crisp bokeh background, clean focal subject, zero text.`,
      layoutPreset: 'center-impact',
    },
    {
      id: `local_c3_${Date.now() + 2}`,
      title: 'Editorial Lower',
      headline: headline3,
      subline: subline3,
      badgeText: badge3,
      primaryColor: p.thirdPrimary,
      secondaryColor: p.thirdSecondary,
      textColor: '#FFFFFF',
      accentColor: p.thirdAccent,
      compositionNote: `Clean lower-third storytelling layout that preserves the entire upper photograph. Ideal for cinematic vlogs, tech desks, and documentaries.`,
      visualPrompt: `Cinematic editorial frame inspired by "${cleanPrompt}", ${style} photography, rich dark shadows along the bottom edge for legible typography, realistic lighting, no text or watermarks.`,
      layoutPreset: 'editorial-lower',
    },
  ];
}

export function isValidOptionalEndpoint(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}
