// Local mock data for the semel. screens.
//
// This module is the single source of truth for all screen data while the app
// runs without a backend. Swapping to Supabase later means replacing these
// exports with async fetchers that return the same shapes — the screens only
// depend on the types and values below, never on how they are produced.

export type Tint = 'teal' | 'orange' | 'white';

// ---------------------------------------------------------------------------
// Formatters
// ---------------------------------------------------------------------------

/** 1284 -> "1'284" (Swiss-style apostrophe thousands separator). */
export function formatNumber(value: number | null | undefined): string {
  return (value ?? 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
}

/** 2400 -> "2.4k", 48200 -> "48.2k", 980 -> "980". */
export function formatCompact(value: number): string {
  if (value < 1000) return value.toString();
  const k = value / 1000;
  const rounded = k >= 100 ? Math.round(k) : Math.round(k * 10) / 10;
  return `${rounded}k`;
}

/** 1620 -> "27:00" (M:SS). */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** 840 -> "14 Min", 3600 -> "1 Std". */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes >= 60) return `${Math.round(minutes / 60)} Std`;
  return `${minutes} Min`;
}

/** 45 -> "€ 45.00". */
export function formatPrice(value: number): string {
  return `€ ${value.toFixed(2)}`;
}

// ---------------------------------------------------------------------------
// Live
// ---------------------------------------------------------------------------

export type LiveShot = {
  user: string;
  city: string;
  spot: string;
  likes: number;
};

export type LivePosition = {
  number: number;
  waitDays: number;
  waiting: number;
  progress: number; // 0..1
  stage: 'stageEntrance';
};

export type LiveState = {
  countdownSeconds: number;
  shot: LiveShot;
  position: LivePosition;
};

export const liveMock: LiveState = {
  countdownSeconds: 27 * 60,
  shot: { user: '@LENA', city: 'LISSABON, ALFAMA', spot: 'MIRADOURO DE SANTA L...', likes: 2400 },
  position: { number: 1284, waitDays: 3, waiting: 18902, progress: 0.75, stage: 'stageEntrance' },
};

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------

export type GalleryShot = {
  id: string;
  time: string;
  user: string;
  initials: string;
  tint: Tint;
  likes: number;
  liked: boolean;
  placeholder: string;
};

export type GalleryState = {
  todayCount: number;
  // Ordered newest-first.
  shots: GalleryShot[];
};

export const galleryMock: GalleryState = {
  todayCount: 1440,
  shots: [
    { id: 'g1', time: '12:04', user: '@mika', initials: 'M', tint: 'teal', likes: 142, liked: true, placeholder: 'gallery-1' },
    { id: 'g2', time: '11:47', user: '@jules', initials: 'J', tint: 'orange', likes: 98, liked: false, placeholder: 'gallery-2' },
    { id: 'g3', time: '11:32', user: '@aya', initials: 'A', tint: 'white', likes: 215, liked: true, placeholder: 'gallery-3' },
    { id: 'g4', time: '10:58', user: '@noah', initials: 'N', tint: 'teal', likes: 76, liked: false, placeholder: 'gallery-4' },
  ],
};

// ---------------------------------------------------------------------------
// Top 100
// ---------------------------------------------------------------------------

export type Top100Goat = {
  id: string;
  user: string;
  sub: string;
  likes: number;
  verified: boolean;
};

export type Top100Podium = {
  id: string;
  rank: number;
  user: string;
  name: string;
  sub: string;
  likes: number;
};

export type Top100Row = {
  id: string;
  rank: number;
  user: string;
  sub: string;
  likes: number;
  change: number;
};

export type Top100Range = {
  goat: Top100Goat;
  podium: Top100Podium[];
  rows: Top100Row[];
};

export type Top100State = {
  all: Top100Range;
  month: Top100Range;
  week: Top100Range;
};

export const top100Mock: Top100State = {
  all: {
    goat: { id: 'all-goat', user: '@elena', sub: '✨ Goldene semel. 2024', likes: 48200, verified: true },
    podium: [
      { id: 'all-p2', rank: 2, user: '@jullan', name: 'Krustenzauber', sub: 'Sauerteig Pur', likes: 36400 },
      { id: 'all-p3', rank: 3, user: '@sophie', name: 'Kaiser-Krone', sub: 'Mohn-Twist', likes: 29800 },
    ],
    rows: [
      { id: 'all-r4', rank: 4, user: '@felix', sub: 'Roggenglück Extra-Dark', likes: 21400, change: 4 },
      { id: 'all-r5', rank: 5, user: '@maya', sub: 'Brioche Wolke #7', likes: 19100, change: 2 },
      { id: 'all-r6', rank: 6, user: '@kai', sub: 'Oliven-Ciabatta Crunch', likes: 16800, change: 0 },
      { id: 'all-r7', rank: 7, user: '@leonie', sub: 'Walnuss-Dinkel Laib', likes: 14300, change: 1 },
      { id: 'all-r8', rank: 8, user: '@basti', sub: 'Brezen-semel. Laugenhit', likes: 12900, change: 5 },
    ],
  },
  month: {
    goat: { id: 'month-goat', user: '@maya', sub: '✨ Brioche Wolke #7', likes: 19100, verified: true },
    podium: [
      { id: 'month-p2', rank: 2, user: '@felix', name: 'Roggenglück', sub: 'Extra-Dark', likes: 15200 },
      { id: 'month-p3', rank: 3, user: '@elena', name: 'Goldene semel.', sub: '2024', likes: 14800 },
    ],
    rows: [
      { id: 'month-r4', rank: 4, user: '@kai', sub: 'Oliven-Ciabatta Crunch', likes: 11200, change: 3 },
      { id: 'month-r5', rank: 5, user: '@sophie', sub: 'Kaiser-Krone Mohn-Twist', likes: 9800, change: 1 },
      { id: 'month-r6', rank: 6, user: '@jullan', sub: 'Krustenzauber Sauerteig Pur', likes: 8400, change: 0 },
      { id: 'month-r7', rank: 7, user: '@noah', sub: 'Sauerteig Klassik', likes: 7100, change: 2 },
      { id: 'month-r8', rank: 8, user: '@aya', sub: 'Mohn-Twist Deluxe', likes: 6500, change: 4 },
    ],
  },
  week: {
    goat: { id: 'week-goat', user: '@kai', sub: '✨ Oliven-Ciabatta Crunch', likes: 8200, verified: true },
    podium: [
      { id: 'week-p2', rank: 2, user: '@maya', name: 'Brioche Wolke', sub: '#7', likes: 7400 },
      { id: 'week-p3', rank: 3, user: '@felix', name: 'Roggenglück', sub: 'Extra-Dark', likes: 6900 },
    ],
    rows: [
      { id: 'week-r4', rank: 4, user: '@aya', sub: 'Mohn-Twist Deluxe', likes: 5100, change: 2 },
      { id: 'week-r5', rank: 5, user: '@noah', sub: 'Sauerteig Klassik', likes: 4700, change: 1 },
      { id: 'week-r6', rank: 6, user: '@sophie', sub: 'Kaiser-Krone Mohn-Twist', likes: 4200, change: 0 },
      { id: 'week-r7', rank: 7, user: '@elena', sub: 'Goldene semel. 2024', likes: 3800, change: 3 },
      { id: 'week-r8', rank: 8, user: '@jullan', sub: 'Krustenzauber Sauerteig Pur', likes: 3100, change: 1 },
    ],
  },
};

// ---------------------------------------------------------------------------
// Market
// ---------------------------------------------------------------------------

export type MarketSpot = {
  id: string;
  rank: number;
  spotId: string;
  seller: string;
  price: number;
  endsInSeconds: number;
  initials: string;
  avatarTint: Tint;
  badge?: { label: string; tint: 'orange' | 'teal' | 'white' };
};

export type MarketHolding = {
  position: number;
  marketValue: number;
  change: number; // percent
};

export type MarketState = {
  holding: MarketHolding;
  top500: number;
  volume24h: number;
  spots: MarketSpot[];
};

export const marketMock: MarketState = {
  holding: { position: 1284, marketValue: 45, change: 14.2 },
  top500: 120,
  volume24h: 142,
  spots: [
    { id: 's42', rank: 42, spotId: 'SPOT #42', seller: '@lukas', price: 180, endsInSeconds: 14 * 60, initials: 'L', avatarTint: 'teal', badge: { label: 'HEISS', tint: 'orange' } },
    { id: 's189', rank: 189, spotId: 'SPOT #189', seller: '@sophia', price: 75, endsInSeconds: 42 * 60, initials: 'S', avatarTint: 'orange' },
    { id: 's512', rank: 512, spotId: 'SPOT #512', seller: '@tim', price: 38, endsInSeconds: 60 * 60, initials: 'T', avatarTint: 'white', badge: { label: 'TOP 500', tint: 'teal' } },
  ],
};

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

export type AccountState = {
  globalRank: number;
  likes: number;
  photoPlaceholder: string;
  email: string;
  username: string;
  phone: string;
  emailConfirmed: boolean;
  passwordSet: boolean;
  phoneVerified: boolean;
  blockedCount: number;
  blocked: string[];
};

export const accountMock: AccountState = {
  globalRank: 14,
  likes: 482,
  photoPlaceholder: 'gallery-1',
  email: 'hallo@beispi...',
  username: '@alexander',
  phone: '+49 170 3489210',
  emailConfirmed: true,
  passwordSet: true,
  phoneVerified: false,
  blockedCount: 3,
  blocked: ['@spam_bot', '@fake_shop', '@noisy_fan'],
};

/** Number of the three verification steps (email, password, phone) that are done. */
export function accountVerifiedCount(a: AccountState): number {
  return (a.emailConfirmed ? 1 : 0) + (a.passwordSet ? 1 : 0) + (a.phoneVerified ? 1 : 0);
}
