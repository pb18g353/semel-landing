import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { PurchasesPackage } from 'react-native-purchases';
import { useTranslation } from 'react-i18next';
import {
  getPurchasePackages,
  getAvailablePurchaseCredits,
  purchasePackage,
  type PurchaseCreditCounts,
  type PurchaseCreditType,
  redeemPurchase,
  restorePurchases,
  syncRevenueCatUser,
} from '../lib/purchases';
import { supabase } from '../lib/supabase';

export default function ShopScreen() {
  const { t } = useTranslation();
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [requiresAccount, setRequiresAccount] = useState(false);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);
  const [credits, setCredits] = useState<PurchaseCreditCounts>({ skip_one: 0, skip_top: 0, extend: 0 });
  const [redeemingType, setRedeemingType] = useState<PurchaseCreditType | null>(null);

  const loadOfferings = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      if (!data.user) throw new Error(t('shop.noUser'));

      setCredits(await getAvailablePurchaseCredits());
      if (data.user.is_anonymous) {
        setRequiresAccount(true);
        setConfigured(false);
        setPackages([]);
        return;
      }

      setRequiresAccount(false);
      const ready = await syncRevenueCatUser(data.user.id);
      setConfigured(ready);
      setPackages(ready ? await getPurchasePackages() : []);
    } catch (error) {
      Alert.alert(t('shop.error'), error instanceof Error ? error.message : t('shop.unknownError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(useCallback(() => {
    void loadOfferings();
  }, [loadOfferings]));

  async function buy(pkg: PurchasesPackage) {
    setPurchasingId(pkg.identifier);
    try {
      const productId = await purchasePackage(pkg);
      if (productId) Alert.alert(t('shop.purchaseComplete'), t('shop.purchaseProcessing'));
    } catch (error) {
      Alert.alert(t('shop.error'), error instanceof Error ? error.message : t('shop.unknownError'));
    } finally {
      setPurchasingId(null);
    }
  }

  async function restore() {
    setLoading(true);
    try {
      await restorePurchases();
      Alert.alert(t('shop.restoreComplete'), t('shop.restoreDescription'));
    } catch (error) {
      Alert.alert(t('shop.error'), error instanceof Error ? error.message : t('shop.unknownError'));
    } finally {
      setLoading(false);
    }
  }

  async function redeem(type: PurchaseCreditType) {
    setRedeemingType(type);
    try {
      await redeemPurchase(type);
      setCredits(await getAvailablePurchaseCredits());
      Alert.alert(t('shop.creditRedeemed'), t(`shop.creditRedeemed_${type}`));
    } catch (error) {
      Alert.alert(t('shop.cannotRedeem'), error instanceof Error ? error.message : t('shop.unknownError'));
    } finally {
      setRedeemingType(null);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void loadOfferings()} tintColor="#FF3B30" />}
    >
      <Text style={styles.eyebrow}>{t('shop.eyebrow')}</Text>
      <Text style={styles.title}>{t('shop.title')}</Text>
      <Text style={styles.description}>{t('shop.description')}</Text>

      {Object.entries(credits).map(([type, count]) => count > 0 && (
        <View style={styles.credit} key={type}>
          <View style={styles.productCopy}>
            <Text style={styles.productTitle}>{t(`shop.credit_${type}`)}</Text>
            <Text style={styles.productDescription}>{t('shop.availableCredits', { count })}</Text>
          </View>
          <TouchableOpacity
            style={styles.redeemButton}
            onPress={() => void redeem(type as PurchaseCreditType)}
            disabled={redeemingType !== null}
          >
            {redeemingType === type
              ? <ActivityIndicator color="#FF3B30" />
              : <Text style={styles.redeemButtonText}>{t('shop.redeem')}</Text>}
          </TouchableOpacity>
        </View>
      ))}

      {requiresAccount && (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>{t('shop.accountRequired')}</Text>
          <Text style={styles.noticeText}>{t('shop.accountRequiredDescription')}</Text>
        </View>
      )}

      {!configured && !requiresAccount && (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>{t('shop.notConfigured')}</Text>
          <Text style={styles.noticeText}>{t('shop.notConfiguredDescription')}</Text>
        </View>
      )}

      {configured && !requiresAccount && !loading && packages.length === 0 && (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>{t('shop.noProducts')}</Text>
          <Text style={styles.noticeText}>{t('shop.noProductsDescription')}</Text>
        </View>
      )}

      {packages.map((pkg) => (
        <View style={styles.product} key={pkg.identifier}>
          <View style={styles.productCopy}>
            <Text style={styles.productTitle}>{pkg.product.title}</Text>
            <Text style={styles.productDescription}>{pkg.product.description}</Text>
          </View>
          <TouchableOpacity
            style={styles.buyButton}
            onPress={() => void buy(pkg)}
            disabled={purchasingId !== null}
          >
            {purchasingId === pkg.identifier
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.buyButtonText}>{pkg.product.priceString}</Text>}
          </TouchableOpacity>
        </View>
      ))}

      {configured && (
        <TouchableOpacity style={styles.restoreButton} onPress={() => void restore()} disabled={loading}>
          <Text style={styles.restoreButtonText}>{t('shop.restore')}</Text>
        </TouchableOpacity>
      )}
      <Text style={styles.legal}>{t('shop.processingNotice')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { padding: 24, paddingBottom: 48 },
  eyebrow: { color: '#FF3B30', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: 20, marginBottom: 10 },
  title: { color: '#fff', fontSize: 28, fontWeight: '700', marginBottom: 10 },
  description: { color: '#aaa', fontSize: 15, lineHeight: 22, marginBottom: 28 },
  notice: { borderLeftWidth: 3, borderLeftColor: '#FF3B30', backgroundColor: '#171717', padding: 16, marginBottom: 16 },
  noticeTitle: { color: '#fff', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  noticeText: { color: '#aaa', fontSize: 14, lineHeight: 20 },
  product: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#2a2a2a', paddingVertical: 18 },
  credit: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#3b3b3b', padding: 16, marginBottom: 10 },
  productCopy: { flex: 1, paddingRight: 16 },
  productTitle: { color: '#fff', fontSize: 17, fontWeight: '700', marginBottom: 5 },
  productDescription: { color: '#999', fontSize: 13, lineHeight: 18 },
  buyButton: { minWidth: 84, minHeight: 44, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FF3B30', borderRadius: 8, paddingHorizontal: 12 },
  buyButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  redeemButton: { minWidth: 92, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#FF3B30', borderRadius: 8, paddingHorizontal: 12 },
  redeemButtonText: { color: '#FF3B30', fontSize: 14, fontWeight: '700' },
  restoreButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#555', borderRadius: 8, marginTop: 24 },
  restoreButtonText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  legal: { color: '#666', fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 18 },
});