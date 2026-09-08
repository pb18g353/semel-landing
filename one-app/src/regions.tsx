import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Region } from './types';
import { colors, radii, spacing, type } from './theme';

const REGION_STORAGE_KEY = 'one-app:selected-region';
const DEFAULT_REGION: Region = 'bern';

interface RegionContextValue {
  region: Region;
  setRegion: (region: Region) => void;
}

const RegionContext = createContext<RegionContextValue | null>(null);

export function RegionProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>(DEFAULT_REGION);

  useEffect(() => {
    void AsyncStorage.getItem(REGION_STORAGE_KEY).then((storedRegion) => {
      if (storedRegion === 'bern' || storedRegion === 'zurich') {
        setRegionState(storedRegion);
      }
    });
  }, []);

  function setRegion(nextRegion: Region) {
    setRegionState(nextRegion);
    void AsyncStorage.setItem(REGION_STORAGE_KEY, nextRegion);
  }

  return (
    <RegionContext.Provider value={{ region, setRegion }}>
      {children}
    </RegionContext.Provider>
  );
}

export function useRegion(): RegionContextValue {
  const value = useContext(RegionContext);
  if (!value) throw new Error('useRegion must be used inside RegionProvider');
  return value;
}

export function RegionSelector() {
  const { region, setRegion } = useRegion();

  return (
    <View style={styles.container} accessibilityRole="radiogroup">
      {(['bern', 'zurich'] as const).map((option) => {
        const selected = option === region;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => setRegion(option)}
            style={[styles.option, selected && styles.optionSelected]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {option === 'bern' ? 'Bern' : 'Zürich'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginRight: spacing.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.sm,
    overflow: 'hidden',
  },
  option: {
    minWidth: 60,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  optionSelected: {
    backgroundColor: colors.accent,
  },
  label: {
    color: colors.text,
    fontSize: type.caption,
    fontWeight: '900',
  },
  labelSelected: {
    color: colors.background,
  },
});
