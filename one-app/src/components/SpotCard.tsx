import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';
import Avatar from './Avatar';
import Badge from './Badge';

type Props = {
  spotId: string;
  seller: string;
  price: string;
  endsIn: string;
  initials: string;
  avatarTint?: 'teal' | 'orange' | 'white';
  badge?: { label: string; tint?: 'orange' | 'teal' | 'white' };
  onBuy?: () => void;
  buyLabel?: string;
};

// Market listing card: avatar, spot id + badge, seller, fixed price, countdown and buy button.
export default function SpotCard({ spotId, seller, price, endsIn, initials, avatarTint = 'white', badge, onBuy, buyLabel }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = getStyles(colors);
  return <View style={styles.spot}>
    <View style={styles.top}>
      <Avatar initials={initials} size={42} tint={avatarTint} />
      <View style={styles.mid}>
        <View style={styles.idRow}>
          <Text style={styles.id}>{spotId}</Text>
          {badge && <Badge tint={badge.tint ?? 'orange'}>{badge.label}</Badge>}
        </View>
        <Text style={styles.from}>{t('semel.market.from', { seller })}</Text>
      </View>
      <View style={styles.price}>
        <Text style={styles.priceLabel}>{t('semel.market.fixedPrice')}</Text>
        <Text style={styles.priceVal}>{price}</Text>
      </View>
    </View>
    <View style={styles.foot}>
      <View style={styles.time}>
        <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.textMuted} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Circle cx="12" cy="12" r="9" /><Path d="M12 7v5l3 2" />
        </Svg>
        <Text style={styles.timeText}>{t('semel.market.endsIn', { time: endsIn })}</Text>
      </View>
      {onBuy && <Pressable accessibilityRole="button" onPress={onBuy}
        style={({ pressed }) => [styles.buy, pressed && styles.pressed]}>
        <Text style={styles.buyText}>{buyLabel ?? t('semel.market.buyNow')}</Text>
        <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M5 12h14" /><Path d="M13 6l6 6-6 6" />
        </Svg>
      </Pressable>}
    </View>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  spot: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 18, padding: 14, marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  mid: { flex: 1 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  id: { fontFamily: fonts.displayBold, fontSize: 16, letterSpacing: -0.3, color: colors.text },
  from: { fontSize: 12, fontWeight: '600', color: colors.textMuted, marginTop: 4 },
  price: { alignItems: 'flex-end' },
  priceLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginBottom: 3, textTransform: 'uppercase' },
  priceVal: { fontFamily: fonts.displayBold, fontSize: 19, letterSpacing: -0.5, color: colors.text },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 13 },
  time: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
  buy: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 9, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },
  buyText: { fontFamily: fonts.displayBold, fontSize: 12, letterSpacing: 0.3, color: colors.onAccent },
}));
