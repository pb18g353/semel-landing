import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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

  if (loading && !user) return <ActivityIndicator style={styles.loader} color="#FF3B30" />;

  if (user && !user.is_anonymous) {
    return (
      <View style={styles.container}>
        <Text style={styles.eyebrow}>{t('account.signedIn')}</Text>
        <Text style={styles.title}>{user.email}</Text>
        <Text style={styles.description}>{t('account.accountReady')}</Text>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => void logout()} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.secondaryButtonText}>{t('account.logout')}</Text>}
        </TouchableOpacity>
      </View>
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
        placeholderTextColor="#777"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <TextInput
        style={styles.input}
        placeholder={t('account.password')}
        placeholderTextColor="#777"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
      />
      <TouchableOpacity style={styles.primaryButton} onPress={() => void submit()} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : (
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
  loader: { flex: 1, backgroundColor: '#000' },
  container: { flex: 1, justifyContent: 'center', backgroundColor: '#000', padding: 24 },
  eyebrow: { color: '#FF3B30', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginBottom: 10 },
  title: { color: '#fff', fontSize: 28, fontWeight: '700', marginBottom: 10 },
  description: { color: '#aaa', fontSize: 15, lineHeight: 22, marginBottom: 28 },
  input: { minHeight: 52, backgroundColor: '#171717', color: '#fff', borderWidth: 1, borderColor: '#333', borderRadius: 8, paddingHorizontal: 16, marginBottom: 12 },
  primaryButton: { minHeight: 52, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FF3B30', borderRadius: 8 },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  secondaryButton: { minHeight: 52, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#555', borderRadius: 8 },
  secondaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  linkText: { color: '#ddd', textAlign: 'center', marginTop: 18, fontSize: 14 },
});