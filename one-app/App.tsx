import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { supabase, supabaseConfigurationError } from './src/lib/supabase';
import { oneShotErrorMessage, restoreOneShotSession } from './src/lib/oneShot';
import OneShotScreen from './src/screens/OneShotScreen';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from './src/theme';
import { ThemeProvider, useTheme } from './src/ThemeContext';
import { useFonts, Rubik_700Bold, Rubik_800ExtraBold } from '@expo-google-fonts/rubik';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import { initI18n } from './src/i18n';

export default function App() {
  return <ThemeProvider><AppRoot /></ThemeProvider>;
}

function AppRoot() {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [i18nReady, setI18nReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    void initI18n().finally(() => { if (mounted) setI18nReady(true); });
    return () => { mounted = false; };
  }, []);

  if (!i18nReady) return <View style={styles.loader}>
    <Text style={styles.title}>one shot.</Text>
    <ActivityIndicator color={colors.accent} />
  </View>;

  return <AppReady />;
}

function AppReady() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  const styles = getStyles(colors);
  const [fontsLoaded, fontError] = useFonts({ Rubik_700Bold, Rubik_800ExtraBold, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userIdentity, setUserIdentity] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initialize = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (supabaseConfigurationError) throw new Error(supabaseConfigurationError);
      const session = await restoreOneShotSession();
      setUserId(session?.user.id ?? null);
      setUserIdentity(session?.user.email ?? session?.user.phone ?? null);
      setUserEmail(session?.user.email ?? null);
      setPhoneVerified(!!session?.user.phone_confirmed_at);
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
      setUserIdentity(session?.user.email ?? session?.user.phone ?? null);
      setUserEmail(session?.user.email ?? null);
      setPhoneVerified(!!session?.user.phone_confirmed_at);
    });
    void initialize();
    return () => listener.subscription.unsubscribe();
  }, [initialize]);

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {loading || (!fontsLoaded && !fontError) || error ? (
        <View style={styles.loader}>
          <Text style={styles.title}>{t('app.brand')}</Text>
          {loading || (!fontsLoaded && !fontError) ? <ActivityIndicator color={colors.accent} accessibilityLabel={t('app.loading')} /> : (
            <>
              <Text style={styles.text}>{error}</Text>
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => void initialize()}>
                <Text style={styles.buttonText}>{t('app.retryStartup')}</Text>
              </Pressable>
              {!supabaseConfigurationError && <Pressable accessibilityRole="button" style={styles.button} onPress={() => setError(null)}>
                <Text style={styles.buttonText}>{t('app.browseAnonym')}</Text>
              </Pressable>}
            </>
          )}
        </View>
      ) : <OneShotScreen key={userId ?? 'public'} userId={userId} userIdentity={userIdentity}
        userEmail={userEmail} phoneVerified={phoneVerified} onPhoneVerified={() => setPhoneVerified(true)} />}
    </SafeAreaProvider>
  );
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  loader: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 24, gap: 20 },
  // System font: the loader can render before custom fonts are available.
  title: { color: colors.accent, fontSize: 30, fontWeight: '800' },
  text: { color: colors.text },
  button: { backgroundColor: colors.inverse, paddingVertical: 15, paddingHorizontal: 20, borderRadius: 999 },
  buttonText: { color: colors.onInverse, fontFamily: fonts.bodyBold, textAlign: 'center' },
}));
