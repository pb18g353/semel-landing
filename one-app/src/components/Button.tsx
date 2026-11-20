import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  label: string;
  onPress?: () => void;
  variant?: 'teal' | 'orange' | 'dark';
  disabled?: boolean;
  style?: object;
};

// Full-width action button: teal or orange fill, dark text, hard shadow.
export default function Button({ label, onPress, variant = 'teal', disabled = false, style }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const bg = variant === 'orange' ? colors.lilac : variant === 'dark' ? colors.inverse : colors.accent;
  const fg = variant === 'dark' ? colors.onInverse : colors.onAccent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.btn, { backgroundColor: bg }, pressed && !disabled && styles.pressed, disabled && styles.disabled, style]}>
    <Text style={[styles.label, { color: fg }]}>{label}</Text>
  </Pressable>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  btn: { width: '100%', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 16, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 3, height: 3 } },
  disabled: { opacity: 0.5 },
  label: { fontFamily: fonts.displayBold, fontSize: 15, letterSpacing: 0.5 },
}));
