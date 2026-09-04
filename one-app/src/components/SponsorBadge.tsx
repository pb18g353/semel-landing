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
      <BadgeCheck color={colors.sponsor} size={14} />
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
    borderWidth: 1,
    borderColor: colors.sponsor,
    borderRadius: radii.sm,
    backgroundColor: colors.sponsorSoft,
  },
  label: {
    color: colors.sponsor,
    fontSize: type.caption,
    fontWeight: '700',
  },
});