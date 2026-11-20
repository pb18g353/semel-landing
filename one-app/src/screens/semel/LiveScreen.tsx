import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';

const HEART_PATH = 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

// Live screen: status row (LIVE badge + countdown), the current shot card
// with user/location/like overlays, and the position card with queue info.
export default function LiveScreen() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return <View>
    <View style={styles.statusRow}>
      <View style={styles.liveBadge}>
        <Text style={styles.liveBadgeText}>LIVE</Text>
      </View>
      <View style={styles.countdownPill}>
        <Svg width={15} height={15} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Circle cx="12" cy="13" r="8" /><Path d="M12 9v4l2.5 2.5" /><Path d="M9 2h6" />
        </Svg>
        <Text style={styles.countdownText}>0:27 MIN.</Text>
      </View>
    </View>

    <View style={styles.shotCard}>
      <View style={styles.userOverlay}>
        <View style={styles.userDot} />
        <Text style={styles.userOverlayText}>@LENA · LISSABON, ALFAMA</Text>
      </View>
      <View style={styles.locOverlay}>
        <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><Circle cx="12" cy="10" r="3" />
        </Svg>
        <Text style={styles.locOverlayText}>MIRADOURO DE SANTA L...</Text>
      </View>
      <View style={styles.likesOverlay}>
        <Svg width={15} height={15} viewBox="0 0 24 24" fill={colors.onPop} stroke={colors.onPop} strokeWidth={1}>
          <Path d={HEART_PATH} />
        </Svg>
        <Text style={styles.likesOverlayText}>2.4k</Text>
      </View>
    </View>

    <View style={styles.posCard}>
      <View style={styles.posPill}>
        <Text style={styles.posPillText}>DEINE POSITION</Text>
      </View>
      <View style={styles.posBody}>
        <View style={styles.posLeft}>
          <Text style={styles.posLabel}>AKTUELLE{'\n'}STARTNUMMER</Text>
          <Text style={styles.posNumber}>#1'284</Text>
        </View>
        <View style={styles.posRight}>
          <View style={styles.waitPill}>
            <Svg width={13} height={13} viewBox="0 0 24 24" stroke={colors.lilac} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M6 2h12" /><Path d="M6 22h12" /><Path d="M8 2c0 4 8 6 8 10s-8 6-8 10" /><Path d="M16 2c0 4-8 6-8 10s8 6 8 10" />
            </Svg>
            <Text style={styles.waitPillText}>CA. 3 TAGE{'\n'}WARTESCHLANGE</Text>
          </View>
          <Text style={styles.posWaiting}>18'902 WARTEN NOCH</Text>
        </View>
      </View>
      <View style={styles.progressTrack}>
        <View style={styles.progressFill} />
      </View>
      <Text style={styles.posStage}>STAGE ENTRANCE</Text>
    </View>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  liveBadge: { backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  liveBadgeText: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.onPop, letterSpacing: 1 },
  countdownPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  countdownText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },

  shotCard: { height: 340, borderWidth: 2, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.lilac, overflow: 'hidden', shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  userOverlay: { position: 'absolute', top: 14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  userDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: colors.success },
  userOverlayText: { fontSize: 12, fontFamily: fonts.bodyBold, color: colors.text },
  locOverlay: { position: 'absolute', bottom: 14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  locOverlayText: { fontSize: 12, fontFamily: fonts.bodyBold, color: colors.text },
  likesOverlay: { position: 'absolute', bottom: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  likesOverlayText: { fontSize: 13, fontFamily: fonts.displayBold, color: colors.onPop },

  posCard: { backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 22, padding: 18, marginTop: 16, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  posPill: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 14 },
  posPillText: { fontSize: 11, fontFamily: fonts.displayBold, color: colors.onAccent, letterSpacing: 1 },
  posBody: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  posLeft: { flexShrink: 1 },
  posLabel: { fontSize: 11, fontFamily: fonts.displayBold, color: colors.onAccent, letterSpacing: 0.5, lineHeight: 15, marginBottom: 4 },
  posNumber: { fontFamily: fonts.displayBold, fontSize: 52, color: colors.onAccent, lineHeight: 52 },
  posRight: { alignItems: 'flex-end' },
  waitPill: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.inverse, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 6 },
  waitPillText: { fontSize: 11, fontFamily: fonts.displayBold, color: colors.onInverse, lineHeight: 14 },
  posWaiting: { fontSize: 12, fontFamily: fonts.bodyBold, color: colors.onAccent },
  progressTrack: { height: 22, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, overflow: 'hidden', marginBottom: 10 },
  progressFill: { width: '75%', height: '100%', backgroundColor: colors.lilac },
  posStage: { textAlign: 'center', fontSize: 11, fontFamily: fonts.displayBold, color: colors.onAccent, letterSpacing: 1.5 },
}));
