import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  label: string;
  value: string;
  valueTint?: 'teal';
  style?: object;
};

// Compact stat tile: small gray label over a Rubik 800 value.
export default function StatCard({ label, value, valueTint, style }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return <View style={[styles.stat, style]}>
    <Text style={styles.label}>{label}</Text>
    <Text style={[styles.value, valueTint === 'teal' && styles.valueTeal]}>{value}</Text>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  stat: { flex: 1, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 14, alignItems: 'center', paddingVertical: 11, paddingHorizontal: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  label: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginBottom: 5, textTransform: 'uppercase' },
  value: { fontFamily: fonts.displayBold, fontSize: 15, letterSpacing: -0.3, color: colors.text },
  valueTeal: { color: colors.accent },
}));
