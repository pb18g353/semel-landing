import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import Avatar from '../../components/Avatar';
import RowCard from '../../components/RowCard';
import { formatCompact, top100Mock, type Top100Range } from '../../lib/semelMock';
import { useSemelTop100 } from '../../lib/semelData';

const HEART_PATH = 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';

const RANGES = ['all', 'month', 'week'] as const;
type RangeKey = (typeof RANGES)[number];

function initialsOf(user: string): string {
  return user.replace(/^@/, '').slice(0, 2).toUpperCase();
}

// Top 100 screen: Hall of Fame pill, range tabs (switch datasets), the GOAT
// card, the silver/bronze podium and the #4–#8 leaderboard rows.
export default function Top100Screen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = getStyles(colors);
  const [range, setRange] = useState<RangeKey>('all');
  const [liked, setLiked] = useState<Record<string, boolean>>({ [top100Mock.all.goat.id]: true });
  const { data: top100 } = useSemelTop100();

  const data: Top100Range = top100[range];
  const goatLiked = !!liked[data.goat.id];

  const toggleLike = (id: string) => setLiked((prev) => ({ ...prev, [id]: !prev[id] }));

  const tabLabels: Record<RangeKey, string> = {
    all: t('semel.top100.allTime'),
    month: t('semel.top100.month'),
    week: t('semel.top100.week'),
  };

  return <View>
    <View style={styles.hofPill}>
      <Text style={styles.hofText}>{t('semel.top100.hallOfFame')}</Text>
    </View>

    <View style={styles.tabs}>
      {RANGES.map((key) => {
        const active = key === range;
        return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active }}
          onPress={() => setRange(key)} style={({ pressed }) => [styles.tabPill, active && styles.tabPillActive, pressed && styles.pressed]}>
          <Text style={[styles.tabText, active && styles.tabTextActive]}>{tabLabels[key]}</Text>
          {active && <View style={styles.tabDot} />}
        </Pressable>;
      })}
    </View>

    <View style={styles.goatCard}>
      <View style={styles.goatPill}>
        <Text style={styles.goatPillText}>{t('semel.top100.theGoat')}</Text>
      </View>
      <View style={styles.goatImg}>
        <Text style={styles.goatImgText}>top100-goat</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('semel.top100.verified')}
          onPress={() => toggleLike(data.goat.id)} style={({ pressed }) => [styles.goatLike, pressed && styles.pressed]}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill={goatLiked ? colors.lilac : 'none'} stroke={goatLiked ? colors.border : colors.text} strokeWidth={1}>
            <Path d={HEART_PATH} />
          </Svg>
          <Text style={styles.goatLikeText}>{formatCompact(data.goat.likes + (goatLiked ? 1 : 0))}</Text>
        </Pressable>
      </View>
      <View style={styles.goatUser}>
        <Avatar initials={initialsOf(data.goat.user)} size={36} tint="orange" />
        <View style={styles.goatUserText}>
          <View style={styles.goatNameRow}>
            <Text style={styles.goatName}>{data.goat.user}</Text>
            {data.goat.verified && <Svg width={16} height={16} viewBox="0 0 24 24" fill={colors.accent}>
              <Path d="M12 2l2.4 2.4 3.4-.5.5 3.4L21 9.6 19.6 12 21 14.4l-2.7 2.3-.5 3.4-3.4-.5L12 22l-2.4-2.4-3.4.5-.5-3.4L3 14.4 4.4 12 3 9.6l2.7-2.3.5-3.4 3.4.5z" />
              <Path d="M9.5 12.2l1.8 1.8 3.4-3.6" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </Svg>}
          </View>
          <Text style={styles.goatSub}>{data.goat.sub}</Text>
        </View>
      </View>
    </View>

    <View style={styles.podium}>
      {data.podium.map((pod, i) => {
        const isSilver = i === 0;
        const podLiked = !!liked[pod.id];
        return <View key={pod.id} style={styles.podCard}>
        <View style={[styles.rankPill, isSilver ? styles.rankSilver : styles.rankBronze]}>
          <Text style={styles.rankPillText}>{isSilver ? '🥈' : '🥉'} #{pod.rank} {isSilver ? t('semel.top100.silver') : t('semel.top100.bronze')}</Text>
        </View>
        <View style={styles.podImg}>
          <Text style={styles.podImgText}>{pod.name}</Text>
          <View style={styles.podBadge}>
            <Text style={styles.podBadgeText}>{pod.user}</Text>
          </View>
        </View>
        <Text style={styles.podName}>{pod.name}</Text>
        <Text style={styles.podSub}>{pod.sub}</Text>
        <View style={styles.podFoot}>
          <Text style={styles.podLikes}>{formatCompact(pod.likes + (podLiked ? 1 : 0))}</Text>
          <Pressable accessibilityRole="button" onPress={() => toggleLike(pod.id)} style={({ pressed }) => [styles.heartBtn, pressed && styles.pressed]}>
            <Svg width={15} height={15} viewBox="0 0 24 24" stroke={podLiked ? colors.danger : colors.text} fill={podLiked ? colors.danger : 'none'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d={HEART_PATH} />
            </Svg>
          </Pressable>
        </View>
      </View>;
      })}
    </View>

    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{t('semel.top100.risers')}</Text>
      <View style={styles.rangePill}>
        <Text style={styles.rangeText}>{t('semel.top100.risersRange')}</Text>
      </View>
    </View>

    {data.rows.map((row) => <RowCard key={row.id} rank={row.rank} user={row.user} sub={row.sub}
      likes={formatCompact(row.likes)}
      change={row.change > 0 ? t('semel.top100.changeUp', { count: row.change }) : t('semel.top100.changeSame')}
      changeDir={row.change > 0 ? 'up' : 'same'} />)}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  hofPill: { alignSelf: 'flex-start', backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  hofText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.onPop, letterSpacing: 0.5 },

  tabs: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, backgroundColor: colors.surface },
  tabPillActive: { backgroundColor: colors.accent, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  tabText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },
  tabTextActive: { color: colors.onAccent },
  tabDot: { width: 7, height: 7, borderRadius: 999, backgroundColor: colors.onAccent },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },

  goatCard: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, padding: 12, marginBottom: 18, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  goatPill: { alignSelf: 'flex-start', backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 10 },
  goatPillText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.onPop, letterSpacing: 0.5 },
  goatImg: { height: 260, borderWidth: 2, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.lightOrange, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  goatImgText: { fontSize: 11, fontFamily: fonts.bodySemiBold, color: colors.textSubtle },
  goatLike: { position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  goatLikeText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },
  goatUser: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  goatUserText: { flex: 1 },
  goatNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  goatName: { fontFamily: fonts.display, fontSize: 16, color: colors.text },
  goatSub: { fontSize: 12, color: colors.textMuted, fontWeight: '500', marginTop: 2 },

  podium: { flexDirection: 'row', gap: 12, marginBottom: 18 },
  podCard: { flex: 1, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, padding: 12, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  rankPill: { alignSelf: 'flex-start', borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 10 },
  rankSilver: { backgroundColor: '#E5E7EB' },
  rankBronze: { backgroundColor: colors.lilac },
  rankPillText: { fontFamily: fonts.displayBold, fontSize: 10, color: colors.text, letterSpacing: 0.5 },
  podImg: { height: 120, borderWidth: 2, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.lightOrange, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  podImgText: { fontSize: 11, fontFamily: fonts.bodySemiBold, color: colors.textSubtle },
  podBadge: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  podBadgeText: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.text },
  podName: { fontFamily: fonts.display, fontSize: 14, color: colors.text, marginTop: 10 },
  podSub: { fontSize: 11, color: colors.textMuted, fontWeight: '500', marginTop: 1 },
  podFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  podLikes: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },
  heartBtn: { width: 32, height: 32, borderRadius: 999, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },

  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionTitle: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.text, letterSpacing: 0.5 },
  rangePill: { marginLeft: 'auto', backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  rangeText: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.onAccent },
}));
