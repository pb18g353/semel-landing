import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme, type ThemePreference } from '../../ThemeContext';
import { changeLanguage, type AppLanguage } from '../../i18n';
import Button from '../../components/Button';
import { accountVerifiedCount, formatNumber } from '../../lib/semelMock';
import { useSemelAccount } from '../../lib/semelData';
import { signOutOneShot } from '../../lib/oneShot';

const HEART_PATH = 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';
const CHECK_PATH = 'M20 6L9 17l-5-5';
const SMS_CODE = '123456';
const THEME_OPTIONS: ThemePreference[] = ['light', 'dark'];

// Account screen: forever pill, photo card, verification status, account
// rows, language/theme choices, blocked list and logout.
export default function AccountScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { t, i18n } = useTranslation();
  const styles = getStyles(colors);

  const { data: accountData } = useSemelAccount();
  const [account, setAccount] = useState(accountData);

  // Re-sync when the hook delivers fresh data (keeps local SMS override until then).
  useEffect(() => {
    setAccount(accountData);
  }, [accountData]);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsSent, setSmsSent] = useState(false);
  const [smsCode, setSmsCode] = useState('');
  const [smsError, setSmsError] = useState(false);
  const [smsSuccess, setSmsSuccess] = useState(false);

  const verified = accountVerifiedCount(account);
  const total = 3;
  const currentLang: AppLanguage = i18n.language === 'de' ? 'de' : 'en';

  const themeLabels: Record<ThemePreference, string> = {
    light: t('semel.account.themeLight'),
    dark: t('semel.account.themeDark'),
    system: t('semel.account.themeSystem'),
  };

  const openSms = () => { setSmsSent(false); setSmsCode(''); setSmsError(false); setSmsSuccess(false); setSmsOpen(true); };

  const logout = () => { void signOutOneShot(); };

  const verifySms = () => {
    if (smsCode.trim() === SMS_CODE) {
      setAccount((prev) => ({ ...prev, phoneVerified: true }));
      setSmsSuccess(true);
      setTimeout(() => setSmsOpen(false), 1200);
    } else {
      setSmsError(true);
    }
  };

  return <View>
    <View style={styles.foreverPill}>
      <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.8 5.9 20.4l1.4-6.8L2.2 9l6.9-.7z" />
      </Svg>
      <Text style={styles.foreverText}>{t('semel.account.forever')}</Text>
    </View>

    <View style={styles.photoCard}>
      <View style={styles.photoFrame}>
        <Text style={styles.photoText}>{account.photoPlaceholder}</Text>
        <View style={styles.globalPill}>
          <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" />
          </Svg>
          <Text style={styles.globalText}>{t('semel.account.globalRank', { rank: account.globalRank })}</Text>
        </View>
        <View style={styles.likeBadge}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill={colors.danger} stroke={colors.border} strokeWidth={1}>
            <Path d={HEART_PATH} />
          </Svg>
          <Text style={styles.likeText}>{formatNumber(account.likes)}</Text>
        </View>
      </View>
    </View>

    <View style={styles.statusRow}>
      <Text style={styles.statusLabel}>{t('semel.account.accountStatus')}</Text>
      <View style={styles.statusPill}>
        <Text style={styles.statusText}>{verified >= total ? t('semel.account.fullyVerified') : t('semel.account.partiallyVerified', { done: verified, total })}</Text>
      </View>
    </View>

    <View style={styles.acctCard}>
      <View style={styles.acctRow}>
        <View style={styles.acctIcon}>
          <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Rect x="2" y="4" width="20" height="16" rx="2" /><Path d="M22 6l-10 7L2 6" />
          </Svg>
        </View>
        <View style={styles.acctInfo}>
          <Text style={styles.acctLabel}>{t('semel.account.email')}</Text>
          <Text style={styles.acctValue}>{account.email}</Text>
        </View>
        {account.emailConfirmed && <View style={[styles.acctBadge, styles.acctBadgeTeal]}>
          <Svg width={12} height={12} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Path d={CHECK_PATH} />
          </Svg>
          <Text style={[styles.acctBadgeText, { color: colors.onAccent }]}>{t('semel.account.confirmed')}</Text>
        </View>}
      </View>

      <View style={styles.acctRow}>
        <View style={styles.acctIcon}>
          <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Rect x="3" y="11" width="18" height="11" rx="2" /><Path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </Svg>
        </View>
        <View style={styles.acctInfo}>
          <Text style={styles.acctLabel}>{t('semel.account.password')}</Text>
          <Text style={styles.acctValue}>••••••••••••</Text>
        </View>
        {account.passwordSet && <View style={styles.acctBadge}>
          <Text style={styles.acctBadgeText}>{t('semel.account.set')}</Text>
        </View>}
      </View>

      <View style={styles.acctRow}>
        <View style={styles.acctIcon}>
          <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx="12" cy="12" r="4" /><Path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
          </Svg>
        </View>
        <View style={styles.acctInfo}>
          <Text style={styles.acctLabel}>{t('semel.account.username')}</Text>
          <Text style={[styles.acctValue, styles.acctValueAt]}>{account.username}</Text>
        </View>
        <View style={styles.editBtn}>
          <Svg width={16} height={16} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M12 20h9" /><Path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
          </Svg>
        </View>
      </View>

      <View style={styles.acctRowCol}>
        <View style={styles.acctRowTop}>
          <View style={styles.acctIcon}>
            <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Rect x="5" y="2" width="14" height="20" rx="2" /><Path d="M12 18h.01" />
            </Svg>
          </View>
          <View style={styles.acctInfo}>
            <Text style={styles.acctLabel}>{t('semel.account.phone')}</Text>
            <Text style={styles.acctValue}>{account.phone}</Text>
          </View>
          {account.phoneVerified && <View style={[styles.acctBadge, styles.acctBadgeTeal]}>
            <Svg width={12} height={12} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <Path d={CHECK_PATH} />
            </Svg>
            <Text style={[styles.acctBadgeText, { color: colors.onAccent }]}>{t('semel.account.confirmed')}</Text>
          </View>}
        </View>
        {!account.phoneVerified && <Pressable accessibilityRole="button" onPress={openSms} style={({ pressed }) => [styles.smsBtn, pressed && styles.pressed]}>
          <Svg width={14} height={14} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Rect x="5" y="2" width="14" height="20" rx="2" /><Path d="M12 18h.01" />
          </Svg>
          <Text style={styles.smsText}>{t('semel.account.verifySms')}</Text>
        </Pressable>}
      </View>
    </View>

    <View style={styles.choiceRow}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: currentLang === 'de' }}
        onPress={() => changeLanguage('de')} style={({ pressed }) => [styles.choicePill, currentLang === 'de' && styles.choicePillActive, pressed && styles.pressed]}>
        <Text style={[styles.choiceText, currentLang === 'de' && styles.choiceTextActive]}>{t('semel.account.languageDe')}</Text>
        <View style={[styles.mark, currentLang === 'de' && styles.markActive]}>
          {currentLang === 'de' && <Svg width={11} height={11} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d={CHECK_PATH} /></Svg>}
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: currentLang === 'en' }}
        onPress={() => changeLanguage('en')} style={({ pressed }) => [styles.choicePill, currentLang === 'en' && styles.choicePillActive, pressed && styles.pressed]}>
        <Text style={[styles.choiceText, currentLang === 'en' && styles.choiceTextActive]}>{t('semel.account.languageEn')}</Text>
        <View style={[styles.mark, currentLang === 'en' && styles.markActive]}>
          {currentLang === 'en' && <Svg width={11} height={11} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d={CHECK_PATH} /></Svg>}
        </View>
      </Pressable>
    </View>

    <View style={styles.choiceRow}>
      {THEME_OPTIONS.map((opt) => {
        const active = preference === opt;
        return <Pressable key={opt} accessibilityRole="button" accessibilityState={{ selected: active }}
          onPress={() => setPreference(opt)} style={({ pressed }) => [styles.choicePill, active && styles.choicePillActive, pressed && styles.pressed]}>
          <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{themeLabels[opt]}</Text>
          <View style={[styles.mark, active && styles.markActive]}>
            {active && <Svg width={11} height={11} viewBox="0 0 24 24" stroke={colors.onAccent} fill="none" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><Path d={CHECK_PATH} /></Svg>}
          </View>
        </Pressable>;
      })}
    </View>

    <Pressable accessibilityRole="button" onPress={() => setBlockedOpen(true)} style={({ pressed }) => [styles.blockedRow, pressed && styles.pressed]}>
      <View style={styles.blockedIcon}>
        <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><Circle cx="9" cy="7" r="4" />
          <Line x1="17" y1="8" x2="22" y2="13" /><Line x1="22" y1="8" x2="17" y2="13" />
        </Svg>
      </View>
      <View style={styles.blockedInfo}>
        <Text style={styles.blockedTitle}>{t('semel.account.blocked')}</Text>
        <Text style={styles.blockedSub}>{t('semel.account.blockedCount', { count: account.blockedCount })}</Text>
      </View>
      <Svg width={18} height={18} viewBox="0 0 24 24" stroke={colors.textMuted} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M9 18l6-6-6-6" />
      </Svg>
    </Pressable>

    <Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.logoutBtn, pressed && styles.pressed]}>
      <Svg width={16} height={16} viewBox="0 0 24 24" stroke={colors.onPop} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><Path d="M16 17l5-5-5-5" /><Path d="M21 12H9" />
      </Svg>
      <Text style={styles.logoutText}>{t('semel.account.logout')}</Text>
    </Pressable>

    <Modal visible={smsOpen} transparent animationType="fade" onRequestClose={() => setSmsOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t('semel.account.smsTitle')}</Text>
          <Text style={styles.modalText}>{t('semel.account.smsText', { phone: account.phone })}</Text>
          {smsSent && <View style={styles.smsInputWrap}>
            <TextInput style={[styles.smsInput, smsError && styles.smsInputError]} value={smsCode}
              onChangeText={(v) => { setSmsCode(v); setSmsError(false); }} placeholder={t('semel.account.smsCodePlaceholder')}
              keyboardType="number-pad" maxLength={6} autoFocus />
            {smsError && <Text style={styles.smsErrorText}>{t('semel.account.smsError')}</Text>}
          </View>}
          <View style={styles.modalActions}>
            {!smsSent
              ? <Button label={t('semel.account.smsSend')} variant="teal" onPress={() => setSmsSent(true)} style={styles.modalBtn} />
              : <React.Fragment>
                <Button label={t('semel.market.buyCancel')} variant="dark" onPress={() => setSmsOpen(false)} style={styles.modalBtn} />
                <Button label={t('semel.account.smsVerify')} variant="teal" onPress={verifySms} style={styles.modalBtn} />
              </React.Fragment>}
          </View>
          {smsSuccess && <Text style={styles.smsSuccessText}>{t('semel.account.smsSuccess')}</Text>}
        </View>
      </View>
    </Modal>

    <Modal visible={blockedOpen} transparent animationType="fade" onRequestClose={() => setBlockedOpen(false)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{t('semel.account.blocked')}</Text>
          <View style={styles.blockedList}>
            {account.blocked.map((user) => <View key={user} style={styles.blockedItem}>
              <Text style={styles.blockedItemText}>{user}</Text>
            </View>)}
          </View>
          <Button label={t('semel.market.buyCancel')} variant="dark" onPress={() => setBlockedOpen(false)} style={styles.modalCloseBtn} />
        </View>
      </View>
    </Modal>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  foreverPill: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 8, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  foreverText: { fontFamily: fonts.displayBold, fontSize: 13, color: colors.onAccent, letterSpacing: 0.5 },

  photoCard: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 20, padding: 12, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  photoFrame: { height: 230, borderWidth: 2, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.lightOrange, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photoText: { fontSize: 11, fontFamily: fonts.bodySemiBold, color: colors.textSubtle },
  globalPill: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  globalText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.onPop, letterSpacing: 0.5 },
  likeBadge: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  likeText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text },

  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  statusLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted },
  statusPill: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  statusText: { fontSize: 12, fontWeight: '600', color: colors.text },

  acctCard: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  acctRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: colors.rowSeparator },
  acctRowCol: { paddingVertical: 14 },
  acctRowTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  acctIcon: { width: 42, height: 42, borderRadius: 12, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  acctInfo: { flex: 1 },
  acctLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, marginBottom: 3 },
  acctValue: { fontSize: 14, fontWeight: '600', color: colors.text },
  acctValueAt: { fontFamily: fonts.displayBold, fontSize: 15 },
  acctBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.surface },
  acctBadgeTeal: { backgroundColor: colors.accent },
  acctBadgeText: { fontFamily: fonts.displayBold, fontSize: 11, color: colors.text, letterSpacing: 0.5 },
  editBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  smsBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 12, paddingVertical: 12, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  smsText: { fontFamily: fonts.displayBold, fontSize: 12, color: colors.onAccent, letterSpacing: 0.3 },

  choiceRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  choicePill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 2, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, backgroundColor: colors.surface },
  choicePillActive: { backgroundColor: colors.accent, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  choiceText: { fontSize: 14, fontWeight: '700', color: colors.text },
  choiceTextActive: { color: colors.onAccent },
  mark: { width: 20, height: 20, borderRadius: 999, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  markActive: { backgroundColor: colors.surface },
  pressed: { transform: [{ translateX: 1 }, { translateY: 1 }], shadowOffset: { width: 2, height: 2 } },

  blockedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 16, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  blockedIcon: { width: 42, height: 42, borderRadius: 12, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  blockedInfo: { flex: 1 },
  blockedTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  blockedSub: { fontSize: 12, color: colors.textMuted, fontWeight: '500', marginTop: 1 },

  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 16, paddingVertical: 15, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  logoutText: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.onPop, letterSpacing: 0.5 },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(18,18,20,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 360, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 20, padding: 20, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  modalTitle: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.text, marginBottom: 8 },
  modalText: { fontSize: 13, color: colors.textMuted, marginBottom: 16, lineHeight: 18 },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalBtn: { flex: 1 },
  modalCloseBtn: { marginTop: 16 },
  smsInputWrap: { marginBottom: 16 },
  smsInput: { borderWidth: 2, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontWeight: '700', color: colors.text, backgroundColor: colors.surface, letterSpacing: 4 },
  smsInputError: { borderColor: colors.danger },
  smsErrorText: { fontSize: 12, color: colors.danger, marginTop: 6, fontWeight: '600' },
  smsSuccessText: { fontSize: 13, color: colors.accent, marginTop: 12, fontWeight: '700', textAlign: 'center' },
  blockedList: { gap: 8, marginBottom: 4 },
  blockedItem: { borderWidth: 2, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: colors.surface },
  blockedItemText: { fontSize: 14, fontWeight: '600', color: colors.text },
}));
