import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { supabase } from '../lib/supabase';

type AuthMode = 'login' | 'register' | 'otp-email' | 'otp-phone' | 'verify-otp';

export default function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpTarget, setOtpTarget] = useState<'email' | 'phone'>('email');

  async function handleEmailLogin() {
    if (!email || !password) return Alert.alert('Fehler', 'Email und Passwort eingeben');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) Alert.alert('Login fehlgeschlagen', error.message);
  }

  async function handleEmailRegister() {
    if (!email || !password) return Alert.alert('Fehler', 'Email und Passwort eingeben');
    if (password.length < 6) return Alert.alert('Fehler', 'Passwort muss mindestens 6 Zeichen haben');
    setLoading(true);
    const { error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) {
      Alert.alert('Registrierung fehlgeschlagen', error.message);
    } else {
      Alert.alert('Willkommen!', 'Account erstellt. Du bist jetzt eingeloggt.');
    }
  }

  async function handleMagicLink() {
    if (!email) return Alert.alert('Fehler', 'Email eingeben');
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ email });
    setLoading(false);
    if (error) {
      Alert.alert('Fehler', error.message);
    } else {
      setOtpTarget('email');
      setMode('verify-otp');
      Alert.alert('Code gesendet', 'Prüfe dein E-Mail Postfach');
    }
  }

  async function handlePhoneOtp() {
    if (!phone) return Alert.alert('Fehler', 'Telefonnummer eingeben');
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    setLoading(false);
    if (error) {
      Alert.alert('Fehler', error.message);
    } else {
      setOtpTarget('phone');
      setMode('verify-otp');
      Alert.alert('Code gesendet', 'Prüfe deine SMS');
    }
  }

  async function handleVerifyOtp() {
    if (!otpCode) return Alert.alert('Fehler', 'Code eingeben');
    setLoading(true);
    const params = otpTarget === 'email'
      ? { email, token: otpCode, type: 'email' as const }
      : { phone, token: otpCode, type: 'sms' as const };
    const { error } = await supabase.auth.verifyOtp(params);
    setLoading(false);
    if (error) Alert.alert('Fehler', error.message);
  }

  async function handleGoogleLogin() {
    Alert.alert('Google Login', 'Google Sign-In benötigt zusätzliche Konfiguration in der Google Cloud Console. Kommt in einem späteren Update.');
  }

  async function handleAppleLogin() {
    Alert.alert('Apple Login', 'Apple Sign-In benötigt einen Apple Developer Account. Kommt in einem späteren Update.');
  }

  if (mode === 'verify-otp') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Code eingeben</Text>
        <Text style={styles.subtitle}>
          Gesendet an {otpTarget === 'email' ? email : phone}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="6-stelliger Code"
          placeholderTextColor="#666"
          value={otpCode}
          onChangeText={setOtpCode}
          keyboardType="number-pad"
          maxLength={6}
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleVerifyOtp} disabled={loading}>
          <Text style={styles.primaryButtonText}>
            {loading ? 'Wird geprüft...' : 'Bestätigen'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode('login')}>
          <Text style={styles.linkText}>← Zurück</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (mode === 'otp-email') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Login mit E-Mail Code</Text>
        <TextInput
          style={styles.input}
          placeholder="deine@email.com"
          placeholderTextColor="#666"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handleMagicLink} disabled={loading}>
          <Text style={styles.primaryButtonText}>
            {loading ? 'Wird gesendet...' : 'Code senden'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode('login')}>
          <Text style={styles.linkText}>← Zurück</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (mode === 'otp-phone') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Login mit Telefon</Text>
        <TextInput
          style={styles.input}
          placeholder="+41 79 123 45 67"
          placeholderTextColor="#666"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <TouchableOpacity style={styles.primaryButton} onPress={handlePhoneOtp} disabled={loading}>
          <Text style={styles.primaryButtonText}>
            {loading ? 'Wird gesendet...' : 'SMS Code senden'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setMode('login')}>
          <Text style={styles.linkText}>← Zurück</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Login / Register
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>📷</Text>
        <Text style={styles.appName}>ONE</Text>
        <Text style={styles.tagline}>Nur einer kann fotografieren.</Text>

        {/* Email + Password */}
        <TextInput
          style={styles.input}
          placeholder="E-Mail"
          placeholderTextColor="#666"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Passwort"
          placeholderTextColor="#666"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {mode === 'login' ? (
          <>
            <TouchableOpacity style={styles.primaryButton} onPress={handleEmailLogin} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Einloggen</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode('register')}>
              <Text style={styles.linkText}>Noch kein Account? Registrieren</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity style={styles.primaryButton} onPress={handleEmailRegister} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Registrieren</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setMode('login')}>
              <Text style={styles.linkText}>Schon registriert? Einloggen</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>oder</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Alternative Login-Methoden */}
        <TouchableOpacity style={styles.altButton} onPress={() => setMode('otp-email')}>
          <Text style={styles.altButtonText}>✉️  Login mit E-Mail Code</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.altButton} onPress={() => setMode('otp-phone')}>
          <Text style={styles.altButtonText}>📱  Login mit Telefon</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.altButton, styles.googleButton]} onPress={handleGoogleLogin}>
          <Text style={styles.altButtonText}>🔵  Mit Google anmelden</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.altButton, styles.appleButton]} onPress={handleAppleLogin}>
          <Text style={[styles.altButtonText, { color: '#000' }]}>🍎  Mit Apple anmelden</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: { fontSize: 60, textAlign: 'center' },
  appName: { fontSize: 36, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginTop: 8 },
  tagline: { fontSize: 14, color: '#888', textAlign: 'center', marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#888', textAlign: 'center', marginBottom: 24 },
  input: {
    backgroundColor: '#1a1a1a',
    color: '#fff',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  primaryButton: {
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  linkText: { color: '#FF3B30', textAlign: 'center', marginBottom: 16, fontSize: 14 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#333' },
  dividerText: { color: '#666', marginHorizontal: 12, fontSize: 13 },
  altButton: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#333',
  },
  altButtonText: { color: '#fff', fontSize: 15 },
  googleButton: { borderColor: '#4285F4' },
  appleButton: { backgroundColor: '#fff', borderColor: '#fff' },
});
