import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type IconName = 'chat' | 'bell' | 'user';

type Props = {
  brand?: string;
  chatBadge?: number;
  onChat?: () => void;
  onBell?: () => void;
  onUser?: () => void;
};

const ICONS: Record<IconName, React.ReactNode> = {
  chat: <Path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />,
  bell: <><Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><Path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  user: <><Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><Circle cx="12" cy="7" r="4" /></>,
};

// Top bar: brand wordmark on the left, three circular icon buttons on the right.
export default function Header({ brand = 'semel.', chatBadge = 0, onChat, onBell, onUser }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const buttons: Array<{ name: IconName; onPress?: () => void; label: string }> = [
    { name: 'chat', onPress: onChat, label: 'Chat' },
    { name: 'bell', onPress: onBell, label: 'Benachrichtigungen' },
    { name: 'user', onPress: onUser, label: 'Profil' },
  ];
  const badgeLabel = chatBadge > 99 ? '99+' : String(chatBadge);
  return <View style={styles.header}>
    <Text style={styles.logo}>{brand}</Text>
    <View style={styles.icons}>
      {buttons.map((b) => <Pressable key={b.name} accessibilityRole="button" accessibilityLabel={b.label}
        onPress={b.onPress} style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
        <Svg width={18} height={18} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{ICONS[b.name]}</Svg>
        {b.name === 'chat' && chatBadge > 0 && <View style={styles.badge} accessibilityLabel={`${chatBadge} ungelesene Nachrichten`}>
          <Text style={styles.badgeText}>{badgeLabel}</Text>
        </View>}
      </Pressable>)}
    </View>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 22, paddingHorizontal: 16, paddingBottom: 10 },
  logo: { fontFamily: fonts.displayBold, fontSize: 27, color: colors.accent, letterSpacing: -0.5 },
  icons: { flexDirection: 'row', gap: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 999, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 10, lineHeight: 12, color: colors.onAccent },
}));
