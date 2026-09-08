import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { Camera, Images, ListOrdered, MapPinned, ShoppingBag, UserRound } from 'lucide-react-native';
import './src/i18n';
import { supabase } from './src/lib/supabase';
import AccountScreen from './src/screens/AccountScreen';
import CurrentScreen from './src/screens/CurrentScreen';
import WaitingScreen from './src/screens/WaitingScreen';
import DatabaseScreen from './src/screens/DatabaseScreen';
import MapScreen from './src/screens/MapScreen';
import ShopScreen from './src/screens/ShopScreen';
import { colors, type } from './src/theme';
import { RegionProvider, RegionSelector } from './src/regions';

const Tab = createBottomTabNavigator();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUserId(session.user.id);
      } else {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) console.error('Guest sign-in error:', error);
        setUserId(data.user?.id ?? null);
      }
      setLoading(false);
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });

    void init();
    return () => listener.subscription.unsubscribe();
  }, []);

  if (loading || !userId) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <RegionProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <Tab.Navigator
          key={userId}
          screenOptions={{
            sceneStyle: { backgroundColor: colors.background },
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.textSubtle,
            tabBarLabelStyle: styles.tabLabel,
            tabBarStyle: styles.tabBar,
            headerStyle: styles.header,
            headerTitleStyle: styles.headerTitle,
            headerTintColor: colors.text,
            headerRight: () => <RegionSelector />,
          }}
        >
        <Tab.Screen
          name={t('tabs.current')}
          component={CurrentScreen}
          options={{ tabBarIcon: ({ color, size }) => <Camera color={color} size={size} /> }}
        />
        <Tab.Screen
          name={t('tabs.queue')}
          component={WaitingScreen}
          options={{ tabBarIcon: ({ color, size }) => <ListOrdered color={color} size={size} /> }}
        />
        <Tab.Screen
          name={t('tabs.database')}
          component={DatabaseScreen}
          options={{ tabBarIcon: ({ color, size }) => <Images color={color} size={size} /> }}
        />
        <Tab.Screen
          name={t('tabs.map')}
          component={MapScreen}
          options={{ tabBarIcon: ({ color, size }) => <MapPinned color={color} size={size} /> }}
        />
        <Tab.Screen
          name={t('tabs.shop')}
          component={ShopScreen}
          options={{ tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} /> }}
        />
        <Tab.Screen
          name={t('tabs.account')}
          component={AccountScreen}
          options={{ tabBarIcon: ({ color, size }) => <UserRound color={color} size={size} /> }}
        />
        </Tab.Navigator>
      </NavigationContainer>
    </RegionProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    height: 70,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: colors.background,
    borderTopColor: colors.border,
    borderTopWidth: 2,
  },
  tabLabel: { fontSize: 10, fontWeight: '900' },
  header: {
    backgroundColor: colors.background,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  headerTitle: { color: colors.text, fontSize: type.label, fontWeight: '900' },
});
