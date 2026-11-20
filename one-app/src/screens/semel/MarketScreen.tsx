import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import StatCard from '../../components/StatCard';
import SpotCard from '../../components/SpotCard';

const SPOTS = [
  { spotId: 'SPOT #42', seller: '@lukas', price: '€ 180', endsIn: '14 Min', initials: 'L', avatarTint: 'teal' as const, badge: { label: 'HEISS', tint: 'orange' as const } },
  { spotId: 'SPOT #189', seller: '@sophia', price: '€ 75', endsIn: '42 Min', initials: 'S', avatarTint: 'orange' as const },
  { spotId: 'SPOT #512', seller: '@tim', price: '€ 38', endsIn: '1 Std', initials: 'T', avatarTint: 'white' as const, badge: { label: 'TOP 500', tint: 'teal' as const } },
];

// Market screen: live market pill, the current holding card, market stats
// and the direct-buy spot listings.
export default function MarketScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);

  return <View>
    <View style={styles.mktPill}>
      <Svg width={15} height={15} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="9" cy="21" r="1" /><Circle cx="20" cy="21" r="1" />
        <Path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </Svg>
      <Text style={styles.mktText}>LIVE MARKTPLATZ</Text>
    </View>

    <View style={styles.holdCard}>
      <View style={styles.holdTag}>
        <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><Circle cx="12" cy="7" r="4" />
        </Svg>
        <Text style={styles.holdTagText}>DEIN AKTUELLER BESITZ</Text>
      </View>
      <Text style={styles.queueNum}>#1'284</Text>
      <View style={styles.wertBox}>
        <View style={styles.wertLeft}>
          <Text style={styles.wertLabel}>GESCHÄTZTER MARKTWERT</Text>
          <Text style={styles.wertVal}>€ 45.00</Text>
        </View>
        <View style={styles.wertChg}>
          <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M3 17l6-6 4 4 7-7" /><Path d="M14 8h6v6" />
          </Svg>
          <Text style={styles.wertChgText}>+14.2%</Text>
        </View>
      </View>
      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.sellBtn, pressed && styles.pressed]}>
        <Svg width={16} height={16} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><Circle cx="7" cy="7" r="1.5" />
        </Svg>
        <Text style={styles.sellText}>VERKAUFEN</Text>
      </Pressable>
    </View>

    <View style={styles.stats}>
      <StatCard label="TOP 500" value="€ 120.00" />
      <StatCard label="24H VOLUMEN" value="142 Spots" valueTint="teal" />
    </View>

    <View style={styles.sectionHead}>
      <View style={styles.sectionTitleRow}>
        <Text style={styles.sectionTitle}>DIREKTKAUF</Text>
        <View style={styles.sectionDot} />
      </View>
      <View style={styles.sortPill}>
        <Text style={styles.sortText}>SORTIERT: RANG</Text>
        <Svg width={13} height={13} viewBox="0 0 24 24" stroke={colors.onInverse} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 5v14" /><Path d="M19 12l-7 7-7-7" />
        </Svg>
      </View>
    </View>

    {SPOTS.map((spot) => <SpotCard key={spot.spotId} spotId={spot.spotId} seller={spot.seller} price={spot.price} endsIn={spot.endsIn} initials={spot.initials} avatarTint={spot.avatarTint} badge={spot.badge} />)}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  mktPill: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  mktText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.onPop, letterSpacing: 0.5 },

  holdCard: { backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 20, padding: 16, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  holdTag: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 6, marginBottom: 14 },
  holdTagText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.text, letterSpacing: 0.5 },
  queueNum: { fontFamily: fonts.displayBold, fontSize: 40, letterSpacing: -1, color: colors.onAccent, lineHeight: 42, marginBottom: 14 },
  wertBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  wertLeft: { flex: 1 },
  wertLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginBottom: 3 },
  wertVal: { fontFamily: fonts.displayBold, fontSize: 20, letterSpacing: -0.5, color: colors.text },
  wertChg: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  wertChgText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.onPop },
  sellBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingVertical: 13, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  sellText: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.onPop, letterSpacing: 0.5 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },

  stats: { flexDirection: 'row', gap: 10, marginBottom: 16 },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.text, letterSpacing: 0.5 },
  sectionDot: { width: 9, height: 9, borderRadius: 999, backgroundColor: colors.accent },
  sortPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.inverse, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  sortText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.onInverse, letterSpacing: 0.3 },
}));
