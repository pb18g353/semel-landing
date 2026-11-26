import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

export type TabId = 'live' | 'gallery' | 'top100' | 'market';

type Props = {
  active: TabId;
  onChange: (tab: TabId) => void;
  labels: Record<TabId, string>;
};

const ICONS: Record<TabId, React.ReactNode> = {
  live: <><Circle cx="12" cy="12" r="10" /><Path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>,
  gallery: <><Rect x="3" y="3" width="7" height="7" rx="1" /><Rect x="14" y="3" width="7" height="7" rx="1" /><Rect x="3" y="14" width="7" height="7" rx="1" /><Rect x="14" y="14" width="7" height="7" rx="1" /></>,
  top100: <><Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" /></>,
  market: <Path d="M7 4v16M7 20l-4-4M7 20l4-4M17 20V4M17 4l-4 4M17 4l4 4" />,
};

const ORDER: TabId[] = ['live', 'gallery', 'top100', 'market'];

// Floating pill navigation: dark bar, gray inactive tabs, white active label with orange icon.
export default function BottomNav({ active, onChange, labels }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = getStyles(colors);
  return <View style={[styles.nav, { bottom: 18 + insets.bottom }]}>
    {ORDER.map((id) => {
      const isActive = id === active;
      const stroke = isActive ? colors.tabActive : colors.tabInactive;
      return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: isActive }}
        accessibilityLabel={labels[id]} onPress={() => onChange(id)} style={styles.tab}>
        <Svg width={19} height={19} viewBox="0 0 24 24" stroke={stroke} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{ICONS[id]}</Svg>
        <Text style={[styles.label, isActive && styles.labelActive]}>{labels[id]}</Text>
      </Pressable>;
    })}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  nav: { position: 'absolute', left: 16, right: 16, backgroundColor: colors.tabBar, borderRadius: 999, flexDirection: 'row', paddingVertical: 11, paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  label: { color: colors.tabInactive, fontSize: 10, fontFamily: fonts.bodySemiBold },
  labelActive: { color: colors.onInverse },
}));
