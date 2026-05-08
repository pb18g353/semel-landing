import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import CurrentScreen from './src/screens/CurrentScreen';
import WaitingScreen from './src/screens/WaitingScreen';
import DatabaseScreen from './src/screens/DatabaseScreen';
import MapScreen from './src/screens/MapScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: '#FF3B30',
          tabBarInactiveTintColor: '#888',
          tabBarStyle: { backgroundColor: '#000', borderTopColor: '#222' },
          headerStyle: { backgroundColor: '#000' },
          headerTintColor: '#fff',
        }}
      >
        <Tab.Screen name="Aktuell" component={CurrentScreen} />
        <Tab.Screen name="Queue" component={WaitingScreen} />
        <Tab.Screen name="Datenbank" component={DatabaseScreen} />
        <Tab.Screen name="Karte" component={MapScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
