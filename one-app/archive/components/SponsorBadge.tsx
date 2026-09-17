import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BadgeCheck } from 'lucide-react-native';
import { colors, radii, spacing, type } from '../theme';

interface SponsorBadgeProps {
  label: string;
}

export default function SponsorBadge({ label }: SponsorBadgeProps) {
  return (
    <View style={styles.badge} accessibilityRole="text">
      <BadgeCheck color={colors.background} size={14} strokeWidth={3} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 26,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderWidth: 2,
    borderColor: colors.sponsor,
    borderRadius: radii.sm,
    backgroundColor: colors.sponsor,
  },
  label: {
    color: colors.background,
    fontSize: type.caption,
    fontWeight: '900',
  },
});