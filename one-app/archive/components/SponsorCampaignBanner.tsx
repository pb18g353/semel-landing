import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gift, Megaphone } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { SponsorCampaign } from '../types';
import { colors, radii, spacing, type } from '../theme';

interface SponsorCampaignBannerProps {
  campaign: SponsorCampaign;
  compact?: boolean;
}

export default function SponsorCampaignBanner({ campaign, compact = false }: SponsorCampaignBannerProps) {
  const { t } = useTranslation();

  return (
    <View style={[styles.container, compact && styles.compactContainer]}>
      <View style={styles.header}>
        <Megaphone color={colors.background} size={16} strokeWidth={3} />
        <Text style={styles.eyebrow}>{t('sponsor.liveMoment')}</Text>
        <Text numberOfLines={1} style={styles.brand}>{campaign.brand_name}</Text>
      </View>
      <Text numberOfLines={compact ? 2 : 3} style={styles.challenge}>{campaign.challenge_text}</Text>
      {campaign.reward_text && (
        <View style={styles.rewardRow}>
          <Gift color={colors.accent} size={15} strokeWidth={2.5} />
          <Text numberOfLines={2} style={styles.reward}>{campaign.reward_text}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    padding: spacing.md,
    backgroundColor: colors.sponsorSoft,
    borderBottomWidth: 2,
    borderBottomColor: colors.sponsor,
  },
  compactContainer: {
    paddingVertical: spacing.sm,
  },
  header: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  eyebrow: {
    color: colors.background,
    backgroundColor: colors.sponsor,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    fontSize: type.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  brand: {
    minWidth: 0,
    flex: 1,
    color: colors.sponsor,
    fontSize: type.body,
    fontWeight: '900',
    textAlign: 'right',
  },
  challenge: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: type.label,
    fontWeight: '900',
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  reward: {
    flex: 1,
    color: colors.textMuted,
    fontSize: type.caption,
    fontWeight: '700',
  },
});