import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  initials: string;
  size?: number;
  tint?: 'teal' | 'orange' | 'white';
  online?: boolean;
};

// Circular avatar with a 2px black border, Rubik initials and an optional online dot.
export default function Avatar({ initials, size = 42, tint = 'white', online = false }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const bg = tint === 'teal' ? colors.accent : tint === 'orange' ? colors.lilac : colors.surface;
  return <View style={[styles.wrap, { width: size, height: size, backgroundColor: bg }]}>
    <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    {online && <View style={styles.dot} />}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  wrap: { borderRadius: 999, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: fonts.displayBold, color: colors.text },
  dot: { position: 'absolute', right: -2, bottom: -2, width: 11, height: 11, borderRadius: 999, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.surface },
}));
