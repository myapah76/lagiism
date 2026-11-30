export interface PlatformColorTheme {
  hex: string;
  barBackground: string;
  badgeStyle: {
    backgroundColor: string;
    color: string;
    borderColor: string;
  };
}

const PLATFORM_THEMES: Record<string, PlatformColorTheme> = {
  WEBSITE: {
    hex: '#111111',
    barBackground: '#111111',
    badgeStyle: { backgroundColor: '#111111', color: '#F4F3EF', borderColor: '#111111' },
  },
  INSTAGRAM: {
    hex: '#E1306C',
    barBackground: 'linear-gradient(135deg, #F58529 0%, #DD2A7B 55%, #8134AF 100%)',
    badgeStyle: { backgroundColor: '#FDF2F8', color: '#BE185D', borderColor: '#E1306C' },
  },
  FACEBOOK: {
    hex: '#1877F2',
    barBackground: '#1877F2',
    badgeStyle: { backgroundColor: '#EFF6FF', color: '#1D4ED8', borderColor: '#1877F2' },
  },
  TIKTOK: {
    hex: '#FE2C55',
    barBackground: 'linear-gradient(135deg, #25F4EE 0%, #111111 45%, #FE2C55 100%)',
    badgeStyle: { backgroundColor: '#FFF1F2', color: '#BE123C', borderColor: '#FE2C55' },
  },
  SHOPEE: {
    hex: '#EE4D2D',
    barBackground: '#EE4D2D',
    badgeStyle: { backgroundColor: '#FFF7ED', color: '#C2410C', borderColor: '#EE4D2D' },
  },
  ZALO: {
    hex: '#0068FF',
    barBackground: '#0068FF',
    badgeStyle: { backgroundColor: '#EFF6FF', color: '#0052CC', borderColor: '#0068FF' },
  },
  LAZADA: {
    hex: '#0F146D',
    barBackground: '#0F146D',
    badgeStyle: { backgroundColor: '#EEF2FF', color: '#0F146D', borderColor: '#0F146D' },
  },
  WALK_IN: {
    hex: '#9E3E24',
    barBackground: '#9E3E24',
    badgeStyle: { backgroundColor: '#FEF2F2', color: '#9E3E24', borderColor: '#9E3E24' },
  },
};

const FALLBACK_COLORS = ['#0D9488', '#7C3AED', '#CA8A04', '#0284C7', '#4B5563'];

export function getPlatformColorTheme(platformCode: string): PlatformColorTheme {
  const key = (platformCode || 'WEBSITE').trim().toUpperCase();
  if (PLATFORM_THEMES[key]) return PLATFORM_THEMES[key];

  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  const hex = FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
  return {
    hex,
    barBackground: hex,
    badgeStyle: { backgroundColor: '#F4F4F5', color: '#27272A', borderColor: hex },
  };
}
