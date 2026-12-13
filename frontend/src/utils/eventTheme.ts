export interface CategoryTheme {
  bannerGradient: string;
  badgeClasses: string;
  imageUrl: string;
  label: string;
}

export const HERO_BANNER_IMAGE = '/images/hero-concert.jpg';

const EVENT_IMAGE_BY_CODE: Record<string, string> = {
  'SUN-FEST-27': '/images/concert.jpg',
  'TECH-SUM-27': '/images/conference.jpg',
  'CRIC-FINAL-27': '/images/sports.jpg',
  'SYMP-THEA-27': '/images/theatre.jpg',
  'ACOUSTIC-27': '/images/acoustic-indie.jpg',
  'AI-DEV-27': '/images/ai-summit.jpg',
  'EDM-GOA-27': '/images/edm-festival.jpg',
  'FOOT-ISL-27': '/images/football-derby.jpg',
  'COMEDY-MUM-27': '/images/comedy-club.jpg',
  'CLASSICAL-27': '/images/classical-music.jpg',
  'STARTUP-EXPO-27': '/images/fintech-expo.jpg',
};

const CATEGORY_IMAGE_POOLS: Record<string, readonly string[]> = {
  concert: [
    '/images/concert.jpg',
    '/images/acoustic-indie.jpg',
    '/images/edm-festival.jpg',
    '/images/classical-music.jpg',
  ],
  conference: [
    '/images/conference.jpg',
    '/images/ai-summit.jpg',
    '/images/fintech-expo.jpg',
  ],
  sports: ['/images/sports.jpg', '/images/football-derby.jpg'],
  theatre: ['/images/theatre.jpg', '/images/comedy-club.jpg'],
};

const CATEGORY_THEMES: Record<string, Omit<CategoryTheme, 'imageUrl'>> = {
  concert: {
    bannerGradient: 'from-fuchsia-700 via-purple-700 to-indigo-900',
    badgeClasses: 'bg-fuchsia-500/30 text-fuchsia-100 border-fuchsia-300/40',
    label: 'Concert',
  },
  conference: {
    bannerGradient: 'from-indigo-700 via-blue-700 to-slate-900',
    badgeClasses: 'bg-sky-500/30 text-sky-100 border-sky-300/40',
    label: 'Conference',
  },
  sports: {
    bannerGradient: 'from-orange-600 via-rose-600 to-slate-900',
    badgeClasses: 'bg-orange-500/30 text-orange-100 border-orange-300/40',
    label: 'Sports',
  },
  theatre: {
    bannerGradient: 'from-amber-600 via-red-700 to-purple-950',
    badgeClasses: 'bg-amber-500/30 text-amber-100 border-amber-300/40',
    label: 'Theatre',
  },
};

const DEFAULT_THEME: Omit<CategoryTheme, 'imageUrl'> = {
  bannerGradient: 'from-slate-800 via-indigo-900 to-slate-950',
  badgeClasses: 'bg-indigo-500/30 text-indigo-100 border-indigo-300/40',
  label: 'Event',
};

const hashCode = (input: string): number => {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
};

const resolveEventImage = (category: string, eventCode?: string): string => {
  const normalizedCode = eventCode?.trim().toUpperCase();
  if (normalizedCode && EVENT_IMAGE_BY_CODE[normalizedCode]) {
    return EVENT_IMAGE_BY_CODE[normalizedCode];
  }

  const normalizedCategory = category.trim().toLowerCase();
  const pool = CATEGORY_IMAGE_POOLS[normalizedCategory];
  if (pool && pool.length > 0) {
    const index = normalizedCode ? hashCode(normalizedCode) % pool.length : 0;
    return pool[index];
  }

  return '/images/concert.jpg';
};

export const getCategoryTheme = (
  category: string,
  eventCode?: string
): CategoryTheme => {
  const base = CATEGORY_THEMES[category.trim().toLowerCase()] ?? DEFAULT_THEME;
  return {
    ...base,
    imageUrl: resolveEventImage(category, eventCode),
  };
};

export const getDateBadgeParts = (
  isoOrDate: string
): { month: string; day: string } => {
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    return { month: 'TBA', day: '--' };
  }
  return {
    month: date.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
    day: String(date.getDate()).padStart(2, '0'),
  };
};
