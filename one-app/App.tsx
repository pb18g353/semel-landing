import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import './src/i18n';
import { supabase } from './src/lib/supabase';
import AccountScreen from './src/screens/AccountScreen';
import CurrentScreen from './src/screens/CurrentScreen';
import WaitingScreen from './src/screens/WaitingScreen';
import DatabaseScreen from './src/screens/DatabaseScreen';
import MapScreen from './src/screens/MapScreen';
import ShopScreen from './src/screens/ShopScreen';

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
      <View style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#FF3B30" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Tab.Navigator
        key={userId}
        screenOptions={{
          tabBarActiveTintColor: '#FF3B30',
          tabBarInactiveTintColor: '#888',
          tabBarStyle: { backgroundColor: '#000', borderTopColor: '#222' },
          headerStyle: { backgroundColor: '#000' },
          headerTintColor: '#fff',
        }}
      >
        <Tab.Screen name={t('tabs.current')} component={CurrentScreen} />
        <Tab.Screen name={t('tabs.queue')} component={WaitingScreen} />
        <Tab.Screen name={t('tabs.database')} component={DatabaseScreen} />
        <Tab.Screen name={t('tabs.map')} component={MapScreen} />
        <Tab.Screen name={t('tabs.shop')} component={ShopScreen} />
        <Tab.Screen name={t('tabs.account')} component={AccountScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
