import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  rank: number;
  user: string;
  sub: string;
  likes: string;
  change?: string;
  changeDir?: 'up' | 'same';
  onPress?: () => void;
};

// Top 100 leaderboard row: rank, user + sub, likes and rank change.
export default function RowCard({ rank, user, sub, likes, change, changeDir = 'same', onPress }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const content = <View style={styles.row}>
    <Text style={styles.rank}>#{rank}</Text>
    <View style={styles.info}>
      <Text style={styles.user} numberOfLines={1}>{user}</Text>
      <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
    </View>
    <View style={styles.stats}>
      <Text style={styles.likes}>{likes}</Text>
      {change && <Text style={[styles.change, changeDir === 'up' ? styles.up : styles.same]}>{change}</Text>}
    </View>
  </View>;
  if (!onPress) return content;
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [pressed && styles.pressed]}>{content}</Pressable>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 10, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },
  rank: { fontFamily: fonts.displayBold, fontSize: 14, width: 26, color: colors.text },
  info: { flex: 1 },
  user: { fontWeight: '700', fontSize: 13, color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted, fontWeight: '500', marginTop: 1 },
  stats: { alignItems: 'flex-end' },
  likes: { fontWeight: '700', fontSize: 13, color: colors.text },
  change: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  up: { color: colors.accent },
  same: { color: colors.textSubtle },
}));
