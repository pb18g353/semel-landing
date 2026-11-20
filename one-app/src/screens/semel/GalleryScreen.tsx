import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import Avatar from '../../components/Avatar';

const HEART_PATH = 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

type Shot = {
  id: string;
  time: string;
  user: string;
  initials: string;
  tint: 'teal' | 'orange' | 'white';
  likes: number;
  liked: boolean;
  placeholder: string;
};

const SHOTS: Shot[] = [
  { id: '1', time: '12:04', user: '@mika', initials: 'M', tint: 'teal', likes: 142, liked: true, placeholder: 'gallery-1' },
  { id: '2', time: '11:47', user: '@jules', initials: 'J', tint: 'orange', likes: 98, liked: false, placeholder: 'gallery-2' },
  { id: '3', time: '11:32', user: '@aya', initials: 'A', tint: 'white', likes: 215, liked: true, placeholder: 'gallery-3' },
  { id: '4', time: '10:58', user: '@noah', initials: 'N', tint: 'teal', likes: 76, liked: false, placeholder: 'gallery-4' },
];

// Gallery screen: today counter, sort tabs and a two-column grid of shots.
export default function GalleryScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [tab, setTab] = useState<'newest' | 'popular'>('newest');
  const [liked, setLiked] = useState<Record<string, boolean>>(
    Object.fromEntries(SHOTS.map((s) => [s.id, s.liked])),
  );

  const toggleLike = (id: string) => setLiked((prev) => ({ ...prev, [id]: !prev[id] }));

  return <View>
    <View style={styles.counterPill}>
      <View style={styles.counterDot} />
      <Text style={styles.counterText}>HEUTE · 1'440 FOTOS</Text>
    </View>

    <View style={styles.tabs}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: tab === 'newest' }}
        onPress={() => setTab('newest')} style={({ pressed }) => [styles.tabPill, tab === 'newest' && styles.tabPillActive, pressed && styles.pressed]}>
        <Text style={[styles.tabText, tab === 'newest' && styles.tabTextActive]}>✦ Neueste</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: tab === 'popular' }}
        onPress={() => setTab('popular')} style={({ pressed }) => [styles.tabPill, tab === 'popular' && styles.tabPillActive, pressed && styles.pressed]}>
        <Text style={[styles.tabText, tab === 'popular' && styles.tabTextActive]}>🔥 Beliebteste</Text>
      </Pressable>
    </View>

    <View style={styles.grid}>
      {SHOTS.map((shot, i) => {
        const isLiked = liked[shot.id];
        return <View key={shot.id} style={[styles.shot, i % 2 === 1 && styles.shotRight]}>
          <View style={styles.shotImg}>
            <Text style={styles.shotPlaceholder}>{shot.placeholder}</Text>
            <View style={styles.timeBadge}>
              <Text style={styles.timeBadgeText}>{shot.time}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={isLiked ? 'Like entfernen' : 'Gefällt mir'}
              onPress={() => toggleLike(shot.id)} style={({ pressed }) => [styles.likeBtn, pressed && styles.pressed]}>
              <Svg width={16} height={16} viewBox="0 0 24 24"
                stroke={isLiked ? colors.danger : colors.text}
                fill={isLiked ? colors.danger : 'none'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Path d={HEART_PATH} />
              </Svg>
            </Pressable>
          </View>
          <View style={styles.shotInfo}>
            <Avatar initials={shot.initials} size={28} tint={shot.tint} />
            <Text style={styles.shotUser}>{shot.user}</Text>
            <Text style={styles.shotLikes}>{shot.likes}</Text>
          </View>
        </View>;
      })}
    </View>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  counterPill: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  counterDot: { width: 9, height: 9, borderRadius: 999, backgroundColor: colors.danger },
  counterText: { fontSize: 12, fontFamily: fonts.displayBold, color: colors.onPop, letterSpacing: 0.4 },

  tabs: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabPill: { borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tabPillActive: { backgroundColor: colors.accent, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  tabText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },
  tabTextActive: { color: colors.onAccent },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },

  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  shot: { width: '48.5%', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, overflow: 'hidden', marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  shotRight: { marginLeft: 0 },
  shotImg: { height: 168, backgroundColor: colors.lightOrange, alignItems: 'center', justifyContent: 'center' },
  shotPlaceholder: { fontSize: 11, fontFamily: fonts.bodySemiBold, color: colors.textSubtle },
  timeBadge: { position: 'absolute', top: 10, left: 10, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  timeBadgeText: { fontSize: 10, fontFamily: fonts.bodyBold, color: colors.text },
  likeBtn: { position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  shotInfo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  shotUser: { fontSize: 13, fontFamily: fonts.bodySemiBold, color: colors.text },
  shotLikes: { marginLeft: 'auto', fontFamily: fonts.displayBold, fontSize: 13, color: colors.text },
}));
