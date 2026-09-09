import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { BadgeCheck, BarChart3, ScanLine } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import ActionButton from './ActionButton';
import { confirmSponsorRewardClaim, getPartnerCampaignDashboard } from '../lib/sponsors';
import { SponsorCampaignDashboard, SponsorRewardRedemption } from '../types';
import { colors, radii, spacing, type } from '../theme';

interface SponsorPartnerPanelProps {
  userId: string;
}

function percentage(part: number, total: number): string {
  return total > 0 ? `${Math.round((part / total) * 100)}%` : '0%';
}

export default function SponsorPartnerPanel({ userId }: SponsorPartnerPanelProps) {
  const { t } = useTranslation();
  const [campaigns, setCampaigns] = useState<SponsorCampaignDashboard[]>([]);
  const [claimCode, setClaimCode] = useState('');
  const [confirmedClaim, setConfirmedClaim] = useState<SponsorRewardRedemption | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getPartnerCampaignDashboard()
      .then((data) => {
        if (active) setCampaigns(data);
      })
      .catch((loadError) => {
        console.error('Partner dashboard error:', loadError);
        if (active) setError(t('partner.loadError'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, t]);

  async function confirmClaim() {
    if (!claimCode.trim()) return;
    setConfirming(true);
    setConfirmedClaim(null);
    setError(null);
    try {
      const claim = await confirmSponsorRewardClaim(claimCode);
      setConfirmedClaim(claim);
      setClaimCode('');
      setCampaigns(await getPartnerCampaignDashboard());
    } catch (confirmationError) {
      console.error('Partner claim confirmation error:', confirmationError);
      setError(t('partner.invalidCode'));
    } finally {
      setConfirming(false);
    }
  }

  if (loading) return <ActivityIndicator color={colors.accent} />;
  if (campaigns.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <BarChart3 color={colors.accent} size={22} strokeWidth={2.5} />
        <Text style={styles.title}>{t('partner.title')}</Text>
      </View>

      {campaigns.map((campaign) => (
        <View key={campaign.campaign_id} style={styles.campaign}>
          <View style={styles.campaignHeader}>
            <Text numberOfLines={1} style={styles.brand}>{campaign.brand_name}</Text>
            <Text style={styles.location}>{campaign.location_key.toUpperCase()}</Text>
          </View>
          <Text numberOfLines={2} style={styles.challenge}>{campaign.challenge_text}</Text>
          <View style={styles.metrics}>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{campaign.queue_joins}</Text>
              <Text style={styles.metricLabel}>{t('partner.queueJoins')}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{campaign.abandoned_joins}</Text>
              <Text style={styles.metricLabel}>{t('partner.abandoned')}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>{campaign.completed_photos}</Text>
              <Text style={styles.metricLabel}>{t('partner.photos')}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {percentage(campaign.completed_photos, campaign.queue_joins)}
              </Text>
              <Text style={styles.metricLabel}>{t('partner.completionRate')}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {percentage(campaign.claimed_rewards, campaign.completed_photos)}
              </Text>
              <Text style={styles.metricLabel}>{t('partner.claimRate')}</Text>
            </View>
            <View style={styles.metric}>
              <Text style={styles.metricValue}>
                {percentage(campaign.redeemed_rewards, campaign.claimed_rewards)}
              </Text>
              <Text style={styles.metricLabel}>{t('partner.redemptionRate')}</Text>
            </View>
          </View>
        </View>
      ))}

      <View style={styles.confirmation}>
        <View style={styles.confirmationTitleRow}>
          <ScanLine color={colors.text} size={19} strokeWidth={2.5} />
          <Text style={styles.confirmationTitle}>{t('partner.confirmTitle')}</Text>
        </View>
        <TextInput
          style={styles.input}
          value={claimCode}
          onChangeText={(value) => setClaimCode(value.toUpperCase())}
          placeholder={t('partner.codePlaceholder')}
          placeholderTextColor={colors.textSubtle}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={10}
        />
        <ActionButton
          label={t('partner.confirm')}
          onPress={confirmClaim}
          disabled={!claimCode.trim()}
          loading={confirming}
          icon={<BadgeCheck color={colors.background} size={18} strokeWidth={2.5} />}
        />
        {confirmedClaim && (
          <View style={styles.success}>
            <BadgeCheck color={colors.success} size={18} strokeWidth={2.5} />
            <Text style={styles.successText}>{t('partner.confirmed')}</Text>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, marginTop: spacing.xxl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: type.title, fontWeight: '900' },
  campaign: {
    padding: spacing.md,
    borderWidth: 2,
    borderColor: colors.sponsor,
    backgroundColor: colors.sponsorSoft,
  },
  campaignHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brand: { flex: 1, color: colors.accent, fontSize: type.label, fontWeight: '900' },
  location: { color: colors.textMuted, fontSize: type.caption, fontWeight: '900' },
  challenge: { marginTop: spacing.xs, color: colors.text, fontSize: type.body, fontWeight: '700' },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  metric: {
    width: '48%',
    minHeight: 64,
    justifyContent: 'center',
    padding: spacing.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  metricValue: { color: colors.accent, fontSize: 22, fontWeight: '900' },
  metricLabel: { color: colors.textMuted, fontSize: type.caption, fontWeight: '700' },
  confirmation: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 2, borderTopColor: colors.border },
  confirmationTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  confirmationTitle: { color: colors.text, fontSize: type.label, fontWeight: '900' },
  input: {
    minHeight: 54,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.sm,
    fontSize: type.label,
    fontWeight: '900',
    textAlign: 'center',
  },
  success: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  successText: { color: colors.success, fontSize: type.body, fontWeight: '900' },
  error: { color: colors.accent, fontSize: type.body, fontWeight: '700' },
});