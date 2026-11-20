import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  children: React.ReactNode;
  tint?: 'orange' | 'teal' | 'white' | 'gray';
  style?: object;
};

// Small rounded badge with a 2px black border and Rubik 800 label.
export default function Badge({ children, tint = 'white', style }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const bg = tint === 'orange' ? colors.lilac : tint === 'teal' ? colors.accent : tint === 'gray' ? colors.border : colors.surface;
  return <View style={[styles.badge, { backgroundColor: bg }, style]}>
    <Text style={styles.text}>{children}</Text>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  text: { fontFamily: fonts.displayBold, fontSize: 9, letterSpacing: 0.5, color: colors.text },
}));
