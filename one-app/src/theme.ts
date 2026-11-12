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

// Design direction C "Soft Pop" (12.11.2026): peach paper, ink, Semel orange plus lilac/lime pop cards.
// Ink text on the orange keeps buttons at WCAG AA (white on #F2602F would only reach ~3.2:1).
export const lightColors = {
  ...colors,
  background: '#FFF6EC',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  border: '#F1E3D3',
  borderStrong: '#2A1F1A',
  text: '#2A1F1A',
  textMuted: '#6E5E54',
  textSubtle: '#7A6A60',
  accent: '#F2602F',
  accentPressed: '#A83C16',
  accentSoft: '#FFE2D3',
  onAccent: '#2A1F1A',
  inverse: '#2A1F1A',
  onInverse: '#FFFFFF',
  lilac: '#CFC3FF',
  lime: '#D7F27A',
  onPop: '#2A1F1A',
  tabBar: '#2A1F1A',
  tabActive: '#D7F27A',
  tabInactive: '#BFB2A8',
  danger: '#C2361F',
  dangerSoft: '#FFDCD3',
  live: '#2E7D4F',
  liveSoft: '#E1F3E6',
  sponsor: '#A83C16',
  sponsorSoft: '#FFE2D3',
  success: '#2E7D4F',
  successSoft: '#E1F3E6',
  info: '#A83C16',
  infoSoft: '#FFE2D3',
  shadow: 'rgba(160, 90, 40, 0.35)',
  overlay: 'rgba(42, 31, 26, 0.55)',
};

export type ThemeColors = typeof lightColors;
export type ColorScheme = 'light' | 'dark';

export const darkColors: ThemeColors = {
  ...lightColors,
  background: '#1A1411',
  surface: '#261E1A',
  surfaceRaised: '#30261F',
  border: '#3D3029',
  borderStrong: '#FFF1E4',
  text: '#FFF1E4',
  textMuted: '#C9B6A8',
  textSubtle: '#A8968A',
  accent: '#FF7A4D',
  accentPressed: '#FF946D',
  accentSoft: '#4A2618',
  onAccent: '#1A1411',
  inverse: '#FFF1E4',
  onInverse: '#1A1411',
  lilac: '#B9AAFF',
  lime: '#C6E35F',
  onPop: '#1A1411',
  tabBar: '#30261F',
  tabActive: '#C6E35F',
  tabInactive: '#A8968A',
  danger: '#FF8A75',
  dangerSoft: '#4A1F18',
  live: '#6FD39A',
  liveSoft: '#173524',
  sponsor: '#FF946D',
  sponsorSoft: '#4A2618',
  success: '#6FD39A',
  successSoft: '#173524',
  info: '#FF946D',
  infoSoft: '#4A2618',
  shadow: 'rgba(0, 0, 0, 0.6)',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

export const themeColors: Record<ColorScheme, ThemeColors> = { light: lightColors, dark: darkColors };

// Builds a StyleSheet once per palette, so components can switch theme without re-creating styles every render.
export function themedStyles<T>(factory: (colors: ThemeColors) => T): (colors: ThemeColors) => T {
  const cache = new Map<ThemeColors, T>();
  return (palette) => {
    let styles = cache.get(palette);
    if (!styles) {
      styles = factory(palette);
      cache.set(palette, styles);
    }
    return styles;
  };
}

export const oneShotFonts = {
  display: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  body: 'Nunito_500Medium',
  bodySemiBold: 'Nunito_700Bold',
  bodyBold: 'Nunito_800ExtraBold',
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