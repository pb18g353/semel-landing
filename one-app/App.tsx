import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { supabase, supabaseConfigurationError } from './src/lib/supabase';
import { oneShotErrorMessage, restoreOneShotSession } from './src/lib/oneShot';
import OneShotScreen from './src/screens/OneShotScreen';
import { oneShotColors as colors } from './src/theme';
import { useFonts, DMSans_400Regular, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { initI18n } from './src/i18n';

export default function App() {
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
  const [fontsLoaded, fontError] = useFonts({ DMSans_400Regular, DMSans_600SemiBold, DMSans_700Bold });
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
      <StatusBar style="dark" />
      {loading || (!fontsLoaded && !fontError) || error ? (
        <View style={styles.loader}>
          <Text style={styles.title}>{t('app.brand')}</Text>
          {loading || (!fontsLoaded && !fontError) ? <ActivityIndicator color={colors.accent} accessibilityLabel={t('app.loading')} /> : (
            <>
              <Text style={styles.text}>{error}</Text>
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => void initialize()}>
                <Text>{t('app.retryStartup')}</Text>
              </Pressable>
              {!supabaseConfigurationError && <Pressable accessibilityRole="button" style={styles.button} onPress={() => setError(null)}>
                <Text>{t('app.browseAnonym')}</Text>
              </Pressable>}
            </>
          )}
        </View>
      ) : <OneShotScreen key={userId ?? 'public'} userId={userId} userIdentity={userIdentity}
        userEmail={userEmail} phoneVerified={phoneVerified} onPhoneVerified={() => setPhoneVerified(true)} />}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 24, gap: 20 },
  title: { color: colors.accent, fontSize: 24, fontWeight: '900' },
  text: { color: colors.text },
  button: { backgroundColor: colors.accent, padding: 16, borderRadius: 6 },
});
