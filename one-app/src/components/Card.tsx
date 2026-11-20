import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  children: React.ReactNode;
  onPress?: () => void;
  tint?: string;
  radius?: number;
  style?: object;
};

// White card with a 2px black border and a hard offset shadow.
export default function Card({ children, onPress, tint, radius = 22, style }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const base = [styles.card, { borderRadius: radius, backgroundColor: tint ?? colors.surface }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [...base, pressed && styles.pressed]}>{children}</Pressable>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  card: { borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 4, height: 4 } },
}));
