import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import { registerOneShotPrivate, signInOneShotBusiness, oneShotErrorMessage } from '../../lib/oneShot';
import Button from '../../components/Button';

type AuthMode = 'login' | 'register';

const EYE_PATH = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z';
const EYE_OFF_PATH = 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22';

// Login / register gate shown before the app. Uses the same Supabase auth
// as the legacy screen; a successful sign-in flips App.tsx into SemelApp.
export default function LoginScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = getStyles(colors);

  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'register') {
        const signedIn = await registerOneShotPrivate(email, password);
        setNotice(t(signedIn ? 'semel.login.registered' : 'semel.login.confirmEmail'));
      } else {
        await signInOneShotBusiness(email, password);
        // App.tsx listens to onAuthStateChange and swaps in SemelApp.
      }
      setPassword('');
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Text style={styles.brand}>semel.</Text>
      <Text style={styles.title}>{t('semel.login.title')}</Text>
      <Text style={styles.subtitle}>{t('semel.login.subtitle')}</Text>

      <View style={styles.card}>
        <View style={styles.modeRow}>
          {(['login', 'register'] as const).map((m) => <Pressable key={m} accessibilityRole="button"
            accessibilityState={{ selected: mode === m }} disabled={busy}
            onPress={() => { setMode(m); setError(null); setNotice(null); }}
            style={[styles.modeBtn, mode === m && styles.modeBtnActive]}>
            <Text style={[styles.modeText, mode === m && styles.modeTextActive]}>{t(`semel.login.mode.${m}`)}</Text>
          </Pressable>)}
        </View>

        <Text style={styles.label}>{t('semel.login.emailLabel')}</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail}
          placeholder={t('semel.login.emailPlaceholder')} placeholderTextColor={colors.textSubtle}
          keyboardType="email-address" autoComplete="email" autoCapitalize="none" editable={!busy} />

        <Text style={styles.label}>{t('semel.login.passwordLabel')}</Text>
        <View style={styles.passwordRow}>
          <TextInput style={[styles.input, styles.passwordInput]} value={password} onChangeText={setPassword}
            placeholder={t('semel.login.passwordPlaceholder')} placeholderTextColor={colors.textSubtle}
            secureTextEntry={!showPassword} autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            editable={!busy} />
          <Pressable accessibilityRole="button" accessibilityLabel={t(showPassword ? 'semel.login.hidePassword' : 'semel.login.showPassword')}
            onPress={() => setShowPassword((v) => !v)} style={styles.eyeBtn}>
            <Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.text} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              {showPassword ? <Path d={EYE_OFF_PATH} /> : <><Path d={EYE_PATH} /><Circle cx="12" cy="12" r="3" /></>}
            </Svg>
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}
        {notice && <Text style={styles.notice}>{notice}</Text>}

        <Button label={t(mode === 'register' ? 'semel.login.register' : 'semel.login.signIn')}
          disabled={busy || !email.trim() || !password} onPress={() => void submit()} />
        {busy && <View style={styles.spinner}><ActivityIndicator color={colors.accent} /></View>}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingTop: 40, paddingBottom: 40 },
  brand: { fontFamily: fonts.displayBold, fontSize: 40, color: colors.accent, letterSpacing: -1, marginBottom: 24 },
  title: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.text, marginBottom: 6 },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.textMuted, marginBottom: 24 },
  card: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 20, padding: 20, gap: 12, shadowColor: colors.shadow, shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  modeBtn: { flex: 1, paddingVertical: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', backgroundColor: colors.background },
  modeBtnActive: { backgroundColor: colors.accent },
  modeText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMuted },
  modeTextActive: { color: colors.onAccent },
  label: { fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.5, color: colors.text, marginTop: 4 },
  input: { fontFamily: fonts.body, fontSize: 15, color: colors.text, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  passwordInput: { flex: 1 },
  eyeBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.danger },
  notice: { fontFamily: fonts.body, fontSize: 13, color: colors.success },
  spinner: { alignItems: 'center', marginTop: 4 },
}));
