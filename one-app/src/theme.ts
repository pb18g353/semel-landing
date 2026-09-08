export const colors = {
  background: '#000000',
  surface: '#0D0D0D',
  surfaceRaised: '#191919',
  border: '#FFFFFF',
  borderStrong: '#FFFFFF',
  text: '#FFFFFF',
  textMuted: '#B8B8B8',
  textSubtle: '#7A7A7A',
  accent: '#E2FF00',
  accentPressed: '#C8E600',
  accentSoft: '#242900',
  live: '#00E5FF',
  liveSoft: '#002C31',
  sponsor: '#E2FF00',
  sponsorSoft: '#242900',
  success: '#00E676',
  successSoft: '#002D17',
  info: '#00E5FF',
  infoSoft: '#002C31',
  overlay: 'rgba(0, 0, 0, 0.92)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 2,
  md: 4,
  lg: 6,
  round: 999,
} as const;

export const type = {
  caption: 12,
  body: 14,
  label: 16,
  title: 24,
  display: 52,
} as const;