import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  children: React.ReactNode;
  active?: boolean;
  onPress?: () => void;
  style?: object;
};

// Rounded pill: white by default, teal with dark text when active.
export default function Pill({ children, active = false, onPress, style }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const content = <Text style={[styles.text, active && styles.textActive]}>{children}</Text>;
  if (!onPress) return <View style={[styles.pill, active && styles.pillActive, style]}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
    style={({ pressed }) => [styles.pill, active && styles.pillActive, style, pressed && styles.pressed]}>
    {content}
  </Pressable>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  pill: { alignSelf: 'flex-start', borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, backgroundColor: colors.surface, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pillActive: { backgroundColor: colors.accent },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },
  text: { color: colors.text, fontSize: 13, fontWeight: '700' },
  textActive: { color: colors.onAccent },
}));
