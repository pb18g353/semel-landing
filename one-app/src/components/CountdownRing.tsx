import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = {
  seconds: number;
  total?: number;
  size?: number;
  accessibilityLabel: string;
  unitLabel: string;
};

const STROKE = 10;
const URGENT_SECONDS = 10;

// The 60-second ring mirrors the Semel ring logo: an almost closed arc that empties clockwise from the top.
export default function CountdownRing({ seconds, total = 60, size = 184, accessibilityLabel, unitLabel }: Props) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const clamped = Math.min(total, Math.max(0, seconds));
  const radius = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = total > 0 ? clamped / total : 0;
  const urgent = clamped <= URGENT_SECONDS;
  const stroke = urgent ? colors.danger : colors.accent;

  return <View accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
    accessibilityValue={{ min: 0, max: total, now: clamped }} style={[styles.wrap, { width: size, height: size }]}>
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.accentSoft} strokeWidth={STROKE} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={stroke} strokeWidth={STROKE} fill="none"
        strokeLinecap="round" strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={circumference * (1 - progress)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </Svg>
    <Text style={[styles.value, { fontSize: size * 0.38 }, urgent && styles.urgent]}>{String(clamped).padStart(2, '0')}</Text>
    <Text style={styles.unit}>{unitLabel}</Text>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  wrap: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  value: { color: colors.text, fontFamily: fonts.displayBold, fontVariant: ['tabular-nums'], letterSpacing: -2, lineHeight: undefined },
  urgent: { color: colors.danger },
  unit: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.bodySemiBold, marginTop: -4 },
}));
