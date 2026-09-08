import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, Check, MapPin, Menu, Star, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Region } from './types';
import { colors, radii, spacing, type } from './theme';

const REGION_STORAGE_KEY = 'one-app:selected-region';
const FAVORITES_STORAGE_KEY = 'one-app:favorite-regions';
const DEFAULT_REGION: Region = 'bern';
const DEFAULT_FAVORITES: Region[] = ['bern', 'zurich'];
const MAX_FAVORITES = 2;

interface LocationOption {
  key: Region;
  label: string;
  shortLabel: string;
  kind: 'region' | 'event';
  parent?: string;
}

export const LOCATION_OPTIONS: LocationOption[] = [
  { key: 'bern', label: 'Bern', shortLabel: 'Bern', kind: 'region' },
  { key: 'zurich', label: 'Zürich', shortLabel: 'Zürich', kind: 'region' },
  { key: 'gurtenfestival', label: 'Gurtenfestival', shortLabel: 'Gurten', kind: 'event', parent: 'Bern' },
  { key: 'street_parade', label: 'Street Parade', shortLabel: 'Parade', kind: 'event', parent: 'Zürich' },
];

const LOCATION_KEYS = new Set<Region>(LOCATION_OPTIONS.map((location) => location.key));

interface RegionContextValue {
  region: Region;
  setRegion: (region: Region) => void;
  favorites: Region[];
  toggleFavorite: (region: Region) => boolean;
}

const RegionContext = createContext<RegionContextValue | null>(null);

export function RegionProvider({ children }: { children: ReactNode }) {
  const [region, setRegionState] = useState<Region>(DEFAULT_REGION);
  const [favorites, setFavorites] = useState<Region[]>(DEFAULT_FAVORITES);

  useEffect(() => {
    void Promise.all([
      AsyncStorage.getItem(REGION_STORAGE_KEY),
      AsyncStorage.getItem(FAVORITES_STORAGE_KEY),
    ]).then(([storedRegion, storedFavorites]) => {
      if (storedRegion && LOCATION_KEYS.has(storedRegion as Region)) {
        setRegionState(storedRegion as Region);
      }

      if (storedFavorites) {
        const parsed = JSON.parse(storedFavorites) as unknown;
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((value): value is Region =>
            typeof value === 'string' && LOCATION_KEYS.has(value as Region),
          ).slice(0, MAX_FAVORITES);
          if (valid.length > 0) setFavorites(valid);
        }
      }
    }).catch((error) => console.warn('Location preferences could not be loaded:', error));
  }, []);

  function setRegion(nextRegion: Region) {
    setRegionState(nextRegion);
    void AsyncStorage.setItem(REGION_STORAGE_KEY, nextRegion);
  }

  function toggleFavorite(location: Region): boolean {
    if (favorites.includes(location)) {
      const nextFavorites = favorites.filter((favorite) => favorite !== location);
      setFavorites(nextFavorites);
      void AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
      return true;
    }

    if (favorites.length >= MAX_FAVORITES) return false;

    const nextFavorites = [...favorites, location];
    setFavorites(nextFavorites);
    void AsyncStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(nextFavorites));
    return true;
  }

  return (
    <RegionContext.Provider value={{ region, setRegion, favorites, toggleFavorite }}>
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
  const { t } = useTranslation();
  const { region, setRegion, favorites, toggleFavorite } = useRegion();
  const [menuVisible, setMenuVisible] = useState(false);

  function chooseLocation(location: Region) {
    setRegion(location);
    setMenuVisible(false);
  }

  function handleFavorite(location: Region) {
    if (!toggleFavorite(location)) {
      Alert.alert(t('locations.favoriteLimitTitle'), t('locations.favoriteLimitDescription'));
    }
  }

  return (
    <>
      <View style={styles.container} accessibilityRole="radiogroup">
        {favorites.map((favorite) => {
          const location = LOCATION_OPTIONS.find((option) => option.key === favorite)!;
          const selected = favorite === region;
          return (
            <Pressable
              key={favorite}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setRegion(favorite)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text numberOfLines={1} style={[styles.label, selected && styles.labelSelected]}>
                {location.shortLabel}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('locations.openMenu')}
          onPress={() => setMenuVisible(true)}
          style={styles.menuButton}
        >
          <Menu color={colors.text} size={19} strokeWidth={2.5} />
        </Pressable>
      </View>

      <Modal
        animationType="slide"
        transparent
        visible={menuVisible}
        onRequestClose={() => setMenuVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setMenuVisible(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.eyebrow}>{t('locations.eyebrow')}</Text>
                <Text style={styles.title}>{t('locations.title')}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('locations.close')}
                onPress={() => setMenuVisible(false)}
                style={styles.closeButton}
              >
                <X color={colors.text} size={22} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.locationList}>
              {LOCATION_OPTIONS.map((location) => {
                const selected = location.key === region;
                const favorite = favorites.includes(location.key);
                const LocationIcon = location.kind === 'event' ? CalendarDays : MapPin;
                return (
                  <View key={location.key} style={[styles.locationRow, selected && styles.locationRowSelected]}>
                    <Pressable style={styles.locationMain} onPress={() => chooseLocation(location.key)}>
                      <LocationIcon color={selected ? colors.background : colors.accent} size={22} />
                      <View style={styles.locationCopy}>
                        <Text style={[styles.locationName, selected && styles.locationNameSelected]}>
                          {location.label}
                        </Text>
                        <Text style={[styles.locationMeta, selected && styles.locationMetaSelected]}>
                          {location.kind === 'event'
                            ? t('locations.eventIn', { parent: location.parent })
                            : t('locations.region')}
                        </Text>
                      </View>
                      {selected && <Check color={colors.background} size={21} strokeWidth={3} />}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={favorite ? t('locations.removeFavorite') : t('locations.addFavorite')}
                      onPress={() => handleFavorite(location.key)}
                      style={styles.favoriteButton}
                    >
                      <Star
                        color={favorite ? colors.background : colors.text}
                        fill={favorite ? colors.accent : 'transparent'}
                        size={22}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
            <Text style={styles.favoriteCount}>
              {t('locations.favoriteCount', { count: favorites.length, max: MAX_FAVORITES })}
            </Text>
          </View>
        </View>
      </Modal>
    </>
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
    width: 68,
    paddingHorizontal: spacing.xs,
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
  menuButton: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
    backgroundColor: colors.background,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
  },
  sheet: {
    maxHeight: '78%',
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    backgroundColor: colors.background,
    borderTopWidth: 2,
    borderColor: colors.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: type.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  title: {
    color: colors.text,
    fontSize: type.title,
    fontWeight: '900',
  },
  closeButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  locationList: {
    gap: spacing.sm,
  },
  locationRow: {
    minHeight: 66,
    flexDirection: 'row',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.sm,
    backgroundColor: colors.background,
  },
  locationRowSelected: {
    backgroundColor: colors.accent,
  },
  locationMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  locationCopy: {
    flex: 1,
  },
  locationName: {
    color: colors.text,
    fontSize: type.label,
    fontWeight: '900',
  },
  locationNameSelected: {
    color: colors.background,
  },
  locationMeta: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: type.caption,
    fontWeight: '700',
  },
  locationMetaSelected: {
    color: colors.background,
  },
  favoriteButton: {
    width: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 2,
    borderLeftColor: colors.border,
  },
  favoriteCount: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: type.caption,
    fontWeight: '800',
    textAlign: 'right',
  },
});
