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

// Design system "semel." (final, light mode):
// cream canvas, white cards, ink (#121214) 2px borders + hard offset shadows,
// teal (#00B2A9) / orange (#FFA500) pops. Rule: teal backgrounds always carry
// ink text (#121214), never white (white on #00B2A9 is only ~2.4:1).
export const lightColors = {
  ...colors,
  background: '#FAF6EC',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  border: '#121214',
  borderStrong: '#121214',
  text: '#121214',
  textMuted: '#6B7280',
  textSubtle: '#9CA3AF',
  accent: '#00B2A9',
  accentPressed: '#00B2A9',
  accentSoft: '#CCF5F3',
  onAccent: '#121214',
  inverse: '#121214',
  onInverse: '#FFFFFF',
  lilac: '#FFA500',
  lime: '#B28E4C',
  onPop: '#121214',
  tabBar: '#121214',
  tabActive: '#FFA500',
  tabInactive: '#9CA3AF',
  danger: '#EF4444',
  dangerSoft: '#FFDAD6',
  live: '#00B2A9',
  liveSoft: '#CCF5F3',
  sponsor: '#00B2A9',
  sponsorSoft: '#CCF5F3',
  success: '#10B981',
  successSoft: '#CCF5F3',
  info: '#00B2A9',
  infoSoft: '#CCF5F3',
  shadow: '#121214',
  overlay: 'rgba(18, 18, 20, 0.55)',
  rowSeparator: '#F0EBE0',
  lightOrange: '#FFE8C2',
};

export type ThemeColors = typeof lightColors;
export type ColorScheme = 'light' | 'dark';

export const darkColors: ThemeColors = {
  ...lightColors,
  background: '#121214',
  surface: '#1E1E20',
  surfaceRaised: '#303032',
  border: '#F3F0F2',
  borderStrong: '#F3F0F2',
  text: '#F3F0F2',
  textMuted: '#C9C6C9',
  textSubtle: '#9A979B',
  accent: '#00B2A9',
  accentPressed: '#33D6CD',
  accentSoft: '#0E3B39',
  onAccent: '#121214',
  inverse: '#F3F0F2',
  onInverse: '#121214',
  // dark: onAccent stays ink (teal is bright enough in dark mode)
  lilac: '#FFA500',
  lime: '#B28E4C',
  onPop: '#121214',
  tabBar: '#1E1E20',
  tabActive: '#FFA500',
  tabInactive: '#9A979B',
  rowSeparator: '#303032',
  lightOrange: '#3A2A12',
  danger: '#FF8A75',
  dangerSoft: '#4A1F18',
  live: '#33D6CD',
  liveSoft: '#0E3B39',
  sponsor: '#33D6CD',
  sponsorSoft: '#0E3B39',
  success: '#33D6CD',
  successSoft: '#0E3B39',
  info: '#33D6CD',
  infoSoft: '#0E3B39',
  shadow: '#000000',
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

// Off-Puff Skate Deck type system: Rubik for display/headlines/labels, Plus Jakarta Sans for body.
export const oneShotFonts = {
  display: 'Rubik_700Bold',
  displayBold: 'Rubik_800ExtraBold',
  body: 'PlusJakartaSans_400Regular',
  bodySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 40,
  xxl: 64,
} as const;

export const radii = {
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  full: 9999,
} as const;

export const type = {
  labelSm: 11,
  labelMd: 13,
  bodySm: 13,
  bodyMd: 15,
  bodyLg: 18,
  headlineSm: 20,
  headlineMd: 24,
  headlineLg: 28,
  displayXl: 38,
} as const;