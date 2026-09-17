import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { User } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import { signInWithEmail, signOutToGuest, upgradeAnonymousAccount } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, radii, spacing, type } from '../theme';
import SponsorPartnerPanel from '../components/SponsorPartnerPanel';

type AuthMode = 'register' | 'login';

export default function AccountScreen() {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<AuthMode>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (mounted) {
        setUser(data.user);
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || password.length < 6) {
      Alert.alert(t('account.error'), t('account.invalidCredentials'));
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        await upgradeAnonymousAccount(normalizedEmail, password);
        Alert.alert(t('account.accountCreated'), t('account.confirmEmail'));
      } else {
        await signInWithEmail(normalizedEmail, password);
      }
      setPassword('');
    } catch (error) {
      Alert.alert(t('account.error'), error instanceof Error ? error.message : t('account.unknownError'));
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    setLoading(true);
    try {
      await signOutToGuest();
      setMode('register');
      setEmail('');
      setPassword('');
    } catch (error) {
      Alert.alert(t('account.error'), error instanceof Error ? error.message : t('account.unknownError'));
    } finally {
      setLoading(false);
    }
  }

  if (loading && !user) return <ActivityIndicator style={styles.loader} color={colors.accent} />;

  if (user && !user.is_anonymous) {
    return (
      <ScrollView style={styles.signedInContainer} contentContainerStyle={styles.signedInContent}>
        <View>
          <Text style={styles.eyebrow}>{t('account.signedIn')}</Text>
          <Text style={styles.title}>{user.email}</Text>
          <Text style={styles.description}>{t('account.accountReady')}</Text>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => void logout()} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.text} /> : <Text style={styles.secondaryButtonText}>{t('account.logout')}</Text>}
          </TouchableOpacity>
        </View>
        <SponsorPartnerPanel userId={user.id} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Text style={styles.eyebrow}>{t('account.guest')}</Text>
      <Text style={styles.title}>{mode === 'register' ? t('account.keepProgress') : t('account.welcomeBack')}</Text>
      <Text style={styles.description}>
        {mode === 'register' ? t('account.upgradeDescription') : t('account.loginDescription')}
      </Text>
      <TextInput
        style={styles.input}
        placeholder={t('account.email')}
        placeholderTextColor={colors.textSubtle}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <TextInput
        style={styles.input}
        placeholder={t('account.password')}
        placeholderTextColor={colors.textSubtle}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
      />
      <TouchableOpacity style={styles.primaryButton} onPress={() => void submit()} disabled={loading}>
        {loading ? <ActivityIndicator color={colors.background} /> : (
          <Text style={styles.primaryButtonText}>{mode === 'register' ? t('account.createAccount') : t('account.login')}</Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setMode(mode === 'register' ? 'login' : 'register')} disabled={loading}>
        <Text style={styles.linkText}>{mode === 'register' ? t('account.haveAccount') : t('account.backToRegister')}</Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, justifyContent: 'center', backgroundColor: colors.background, padding: spacing.xxl },
  signedInContainer: { flex: 1, backgroundColor: colors.background },
  signedInContent: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl },
  eyebrow: { color: colors.accent, fontSize: type.caption, fontWeight: '900', textTransform: 'uppercase', marginBottom: spacing.sm },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', marginBottom: spacing.sm },
  description: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginBottom: 28 },
  input: { minHeight: 54, backgroundColor: colors.surface, color: colors.text, borderWidth: 2, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.lg, marginBottom: spacing.md, fontWeight: '700' },
  primaryButton: { minHeight: 54, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.accent, borderRadius: radii.sm },
  primaryButtonText: { color: colors.background, fontSize: type.label, fontWeight: '900' },
  secondaryButton: { minHeight: 54, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: colors.border, borderRadius: radii.sm },
  secondaryButtonText: { color: colors.text, fontSize: type.label, fontWeight: '900' },
  linkText: { color: colors.accent, textAlign: 'center', marginTop: spacing.lg, fontSize: type.body, fontWeight: '800' },
});