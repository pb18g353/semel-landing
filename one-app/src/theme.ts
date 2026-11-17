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

// Design system "Off-Puff Skate Deck" (Stitch Light Mode, final):
// canvas cream, ink borders + hard offset shadows, teal/amber/ochre pops.
// Ink text on the hero teal keeps buttons readable (white on #00B2A9 is ~2.4:1).
export const lightColors = {
  ...colors,
  background: '#FFFBF5',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  border: '#121214',
  borderStrong: '#121214',
  text: '#121214',
  textMuted: '#3C4948',
  textSubtle: '#6C7A78',
  accent: '#00B2A9',
  accentPressed: '#006A64',
  accentSoft: '#D8F3F1',
  onAccent: '#FFFBF5',
  inverse: '#121214',
  onInverse: '#FFFBF5',
  lilac: '#FFA504',
  lime: '#BF9A57',
  onPop: '#121214',
  tabBar: '#121214',
  tabActive: '#FFA504',
  tabInactive: '#8A9493',
  danger: '#BA1A1A',
  dangerSoft: '#FFDAD6',
  live: '#006A64',
  liveSoft: '#D8F3F1',
  sponsor: '#006A64',
  sponsorSoft: '#D8F3F1',
  success: '#006A64',
  successSoft: '#D8F3F1',
  info: '#006A64',
  infoSoft: '#D8F3F1',
  shadow: '#121214',
  overlay: 'rgba(18, 18, 20, 0.55)',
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
  lilac: '#FFA504',
  lime: '#BF9A57',
  onPop: '#121214',
  tabBar: '#1E1E20',
  tabActive: '#FFA504',
  tabInactive: '#9A979B',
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
  bodySemiBold: 'PlusJakartaSans_500Medium',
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