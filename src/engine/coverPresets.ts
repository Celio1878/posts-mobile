export type CoverAspectRatio = '16:9' | '1:1' | '4:5';

export interface CoverThemePreset {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textColor: string;
  mutedColor: string;
}

export const COVER_ASPECT_RATIOS: Record<
  CoverAspectRatio,
  { label: string; width: number; height: number }
> = {
  '16:9': { label: '16:9 Wide (LinkedIn / X / Substack)', width: 1024, height: 576 },
  '1:1': { label: '1:1 Square (Instagram / Facebook)', width: 1080, height: 1080 },
  '4:5': { label: '4:5 Portrait (Instagram Feed)', width: 1080, height: 1350 },
};

export const COVER_THEMES: CoverThemePreset[] = [
  {
    id: 'midnight_cobalt',
    label: 'Midnight Cobalt',
    bgStart: '#0B1226',
    bgEnd: '#1E3A8A',
    accent: '#38BDF8',
    textColor: '#F8FAFC',
    mutedColor: '#93C5FD',
  },
  {
    id: 'amber_pulse',
    label: 'Amber Pulse',
    bgStart: '#18110B',
    bgEnd: '#78350F',
    accent: '#F59E0B',
    textColor: '#FFFBEB',
    mutedColor: '#FCD34D',
  },
  {
    id: 'emerald_grid',
    label: 'Emerald Grid',
    bgStart: '#061A16',
    bgEnd: '#065F46',
    accent: '#34D399',
    textColor: '#ECFDF5',
    mutedColor: '#6EE7B7',
  },
  {
    id: 'violet_editorial',
    label: 'Violet Editorial',
    bgStart: '#140E24',
    bgEnd: '#4C1D95',
    accent: '#C084FC',
    textColor: '#FAF5FF',
    mutedColor: '#DDD6FE',
  },
  {
    id: 'slate_minimal',
    label: 'Slate Minimal',
    bgStart: '#0F172A',
    bgEnd: '#1E293B',
    accent: '#F8FAFC',
    textColor: '#F8FAFC',
    mutedColor: '#94A3B8',
  },
  {
    id: 'sunset_coral',
    label: 'Sunset Coral',
    bgStart: '#230D14',
    bgEnd: '#9F1239',
    accent: '#FB7185',
    textColor: '#FFF1F2',
    mutedColor: '#FDA4AF',
  },
];

export function wrapCoverLines(text: string, maxCharsPerLine = 26, maxLines = 4): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['PostsHub Studio'];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word.length > maxCharsPerLine ? `${word.slice(0, maxCharsPerLine - 1)}…` : word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}
