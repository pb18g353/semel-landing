import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import StatCard from '../../components/StatCard';
import SpotCard from '../../components/SpotCard';
import Button from '../../components/Button';
import { formatDuration, formatNumber, formatPrice, type MarketHolding, type MarketSpot } from '../../lib/semelMock';
import { useSemelMarket } from '../../lib/semelData';

// Market screen: live market pill, the current holding card, market stats
// and the direct-buy spot listings with a simulated buy flow.
export default function MarketScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = getStyles(colors);

  const { data: market, buy, sell, cancelSell, ownListing } = useSemelMarket();
  const [spots, setSpots] = useState<MarketSpot[]>(market.spots);
  const [holding, setHolding] = useState<MarketHolding>(market.holding);
  const [secondsLeft, setSecondsLeft] = useState<Record<string, number>>(() =>
    Object.fromEntries(market.spots.map((s) => [s.id, s.endsInSeconds])));
  const [buyingSpot, setBuyingSpot] = useState<MarketSpot | null>(null);
  const [success, setSuccess] = useState<{ kind: 'buy' | 'sell'; spot?: string } | null>(null);
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [sellPrice, setSellPrice] = useState('');
  const [sellBusy, setSellBusy] = useState(false);
  const [sellError, setSellError] = useState<string | null>(null);

  // Sync local state when real data (re)loads.
  useEffect(() => {
    setSpots(market.spots);
    setHolding(market.holding);
    setSecondsLeft(Object.fromEntries(market.spots.map((s) => [s.id, s.endsInSeconds])));
  }, [market]);

  // Tick every spot countdown down once per second.
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        const next: Record<string, number> = {};
        for (const [id, secs] of Object.entries(prev)) next[id] = Math.max(0, secs - 1);
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-dismiss the success banner.
  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 3500);
    return () => clearTimeout(timer);
  }, [success]);

  const confirmBuy = async () => {
    if (!buyingSpot) return;
    const ok = await buy(buyingSpot.id);
    if (ok) {
      setSpots((prev) => prev.filter((s) => s.id !== buyingSpot.id));
      setHolding({ position: buyingSpot.rank, marketValue: buyingSpot.price, change: 0 });
      setSuccess({ kind: 'buy', spot: buyingSpot.spotId });
    }
    setBuyingSpot(null);
  };

  const openSellModal = () => {
    setSellPrice('');
    setSellError(null);
    setSellModalOpen(true);
  };

  const closeSellModal = () => {
    Keyboard.dismiss();
    setSellModalOpen(false);
  };

  const confirmSell = async () => {
    if (sellBusy) return;
    const trimmed = sellPrice.trim();
    const price = trimmed === '' ? undefined : Number(trimmed.replace(',', '.'));
    if (trimmed !== '' && (!Number.isFinite(price) || (price as number) <= 0)) {
      setSellError(t('semel.market.sellError'));
      return;
    }
    setSellBusy(true);
    setSellError(null);
    const ok = await sell(price);
    setSellBusy(false);
    if (ok) {
      closeSellModal();
      setSuccess({ kind: 'sell' });
    } else {
      setSellError(t('semel.market.sellError'));
    }
  };

  const confirmCancelSell = async () => {
    if (sellBusy) return;
    setSellBusy(true);
    const ok = await cancelSell();
    setSellBusy(false);
    setCancelModalOpen(false);
  };

  return <View style={styles.root}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.mktPill}>
      <Svg width={15} height={15} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="9" cy="21" r="1" /><Circle cx="20" cy="21" r="1" />
        <Path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </Svg>
      <Text style={styles.mktText}>{t('semel.market.liveMarket')}</Text>
    </View>

    {success && <View style={styles.successBanner}>
      <Svg width={16} height={16} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M20 6L9 17l-5-5" />
      </Svg>
      <Text style={styles.successText}>
        {success.kind === 'buy'
          ? t('semel.market.buySuccess', { spot: success.spot })
          : t('semel.market.sellSuccess')}
      </Text>
    </View>}

    <View style={styles.holdCard}>
      <View style={styles.holdTag}>
        <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><Circle cx="12" cy="7" r="4" />
        </Svg>
        <Text style={styles.holdTagText}>{t('semel.market.yourHolding')}</Text>
      </View>
      <Text style={styles.queueNum}>#{formatNumber(holding.position)}</Text>
      <View style={styles.wertBox}>
        <View style={styles.wertLeft}>
          <Text style={styles.wertLabel}>{t('semel.market.marketValue')}</Text>
          <Text style={styles.wertVal}>{formatPrice(holding.marketValue)}</Text>
        </View>
        <View style={styles.wertChg}>
          <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M3 17l6-6 4 4 7-7" /><Path d="M14 8h6v6" />
          </Svg>
          <Text style={styles.wertChgText}>+{holding.change}%</Text>
        </View>
      </View>
      {ownListing ? (
        <View style={styles.sellActiveRow}>
          <View style={styles.sellActiveBadge}>
            <Text style={styles.sellActiveText}>{t('semel.market.sellActive')}</Text>
            {ownListing.price != null && (
              <Text style={styles.sellActivePrice}>{formatPrice(ownListing.price)}</Text>
            )}
          </View>
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.sellCancelBtn, pressed && styles.pressed]} onPress={() => setCancelModalOpen(true)}>
            <Text style={styles.sellCancelText}>{t('semel.market.sellCancel')}</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.sellBtn, pressed && styles.pressed]} onPress={openSellModal}>
          <Svg width={16} height={16} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><Circle cx="7" cy="7" r="1.5" />
          </Svg>
          <Text style={styles.sellText}>{t('semel.market.sell')}</Text>
        </Pressable>
      )}
    </View>

    <View style={styles.stats}>
      <StatCard label={t('semel.market.top500')} value={formatPrice(market.top500)} />
      <StatCard label={t('semel.market.volume24h')} value={t('semel.market.volumeSpots', { count: market.volume24h })} valueTint="teal" />
    </View>

    <View style={styles.sectionHead}>
      <View style={styles.sectionTitleRow}>
        <Text style={styles.sectionTitle}>{t('semel.market.directBuy')}</Text>
        <View style={styles.sectionDot} />
      </View>
      <View style={styles.sortPill}>
        <Text style={styles.sortText}>{t('semel.market.sortedByRank')}</Text>
        <Svg width={13} height={13} viewBox="0 0 24 24" stroke={colors.onInverse} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M12 5v14" /><Path d="M19 12l-7 7-7-7" />
        </Svg>
      </View>
    </View>

    {spots.map((spot) => <SpotCard key={spot.id} spotId={spot.spotId} seller={spot.seller}
      price={formatPrice(spot.price)} endsIn={formatDuration(secondsLeft[spot.id] ?? 0)}
      initials={spot.initials} avatarTint={spot.avatarTint}
      badge={spot.badge ? { label: t('semel.market.hot'), tint: spot.badge.tint } : undefined}
      onBuy={() => setBuyingSpot(spot)} />)}
    </ScrollView>

    <Modal visible={!!buyingSpot} transparent animationType="fade" onRequestClose={() => setBuyingSpot(null)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t('semel.market.buyTitle')}</Text>
          {buyingSpot && <Text style={styles.modalText}>{t('semel.market.buyText', { spot: buyingSpot.spotId, seller: buyingSpot.seller, price: formatPrice(buyingSpot.price) })}</Text>}
          <View style={styles.modalActions}>
            <Button label={t('semel.market.buyCancel')} variant="dark" onPress={() => setBuyingSpot(null)} style={styles.modalBtn} />
            <Button label={t('semel.market.buyConfirm')} variant="teal" onPress={confirmBuy} style={styles.modalBtn} />
          </View>
        </View>
      </View>
    </Modal>

    <Modal visible={sellModalOpen} transparent animationType="fade" onRequestClose={closeSellModal}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t('semel.market.sellTitle')}</Text>
          <Text style={styles.modalText}>{t('semel.market.sellText', { position: formatNumber(holding.position) })}</Text>
          <Text style={styles.sellPriceLabel}>{t('semel.market.sellPriceLabel')}</Text>
          <TextInput
            style={styles.sellPriceInput}
            value={sellPrice}
            onChangeText={setSellPrice}
            placeholder={t('semel.market.sellPricePlaceholder')}
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={confirmSell}
          />
          <Text style={styles.sellPriceHint}>{t('semel.market.sellPriceHint')}</Text>
          {sellError && <Text style={styles.sellErrorText}>{sellError}</Text>}
          <View style={styles.modalActions}>
            <Button label={t('semel.market.sellCancel')} variant="dark" onPress={closeSellModal} style={styles.modalBtn} />
            <Button label={t('semel.market.sellConfirm')} variant="teal" onPress={confirmSell} disabled={sellBusy} style={styles.modalBtn} />
          </View>
        </View>
      </View>
    </Modal>

    <Modal visible={cancelModalOpen} transparent animationType="fade" onRequestClose={() => setCancelModalOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t('semel.market.sellCancelTitle')}</Text>
          <Text style={styles.modalText}>{t('semel.market.sellCancelText', { position: formatNumber(holding.position) })}</Text>
          <View style={styles.modalActions}>
            <Button label={t('semel.market.sellCancel')} variant="dark" onPress={() => setCancelModalOpen(false)} style={styles.modalBtn} />
            <Button label={t('semel.market.sellCancelConfirm')} variant="teal" onPress={confirmCancelSell} disabled={sellBusy} style={styles.modalBtn} />
          </View>
        </View>
      </View>
    </Modal>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120 },
  successBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 9, marginBottom: 14, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  successText: { fontFamily: fonts.displayBold, fontSize: 12, color: colors.onAccent, letterSpacing: 0.3 },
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
  sellActiveRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sellActiveBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  sellActiveText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.onPop, letterSpacing: 0.5 },
  sellActivePrice: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.onPop },
  sellCancelBtn: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 11, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  sellCancelText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.text, letterSpacing: 0.5 },
  sellPriceLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginBottom: 6 },
  sellPriceInput: { backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.displayBold, fontSize: 18, color: colors.text, marginBottom: 8 },
  sellPriceHint: { fontSize: 12, color: colors.textMuted, lineHeight: 17, marginBottom: 14 },
  sellErrorText: { fontSize: 13, fontWeight: '700', color: colors.danger, marginBottom: 14 },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },

  stats: { flexDirection: 'row', gap: 10, marginBottom: 16 },

  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { fontFamily: fonts.displayBold, fontSize: 19, color: colors.text, letterSpacing: 0.5 },
  sectionDot: { width: 9, height: 9, borderRadius: 999, backgroundColor: colors.accent },
  sortPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.inverse, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  sortText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.onInverse, letterSpacing: 0.3 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(18,18,20,0.55)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: { width: '100%', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 20, padding: 20, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  modalTitle: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.text, letterSpacing: 0.3, marginBottom: 10 },
  modalText: { fontSize: 14, color: colors.textMuted, lineHeight: 20, marginBottom: 18 },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1 },
}));
