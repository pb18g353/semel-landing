import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Check, ImagePlus, RefreshCw, Trash2, Video, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import {
  assignOneShotBrandAsset, deleteRetiredOneShotBrandAssetMedia, getOneShotBrandAssets,
  OneShotBrandAsset, OneShotEntry, oneShotErrorMessage, retireOneShotBrandAsset,
  uploadOneShotBrandAsset,
} from '../lib/oneShot';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

type Props = { entry: OneShotEntry | null; disabled?: boolean; onChanged: () => void };

function ActionButton({ title, onPress, icon: Icon, disabled = false, danger = false }: {
  title: string; onPress: () => void; icon: React.ComponentType<{ size?: number; color?: string }>;
  disabled?: boolean; danger?: boolean;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.action,
      danger && styles.dangerAction, pressed && !disabled && styles.pressed, disabled && styles.disabled]}>
    <Icon size={17} color={danger ? colors.danger : colors.text} />
    <Text style={[styles.actionText, danger && styles.dangerText]}>{title}</Text>
  </Pressable>;
}

export default function BrandContentPanel({ entry, disabled = false, onChanged }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [assets, setAssets] = useState<OneShotBrandAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setAssets(await getOneShotBrandAssets());
      setError(null);
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function act(work: () => Promise<void>) {
    if (busy || disabled) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await work();
      await refresh();
      onChanged();
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function pickMedia(mediaType: 'photo' | 'video', retryAsset?: OneShotBrandAsset) {
    if (busy || disabled) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new Error(t('errors.permissionDenied'));
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: mediaType === 'photo' ? ['images'] : ['videos'],
        quality: 1,
        videoMaxDuration: 30,
        videoExportPreset: ImagePicker.VideoExportPreset.H264_1920x1080,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      await uploadOneShotBrandAsset(asset.uri, mediaType, mediaType === 'video' ? asset.duration ?? null : null,
        asset.mimeType ?? null, retryAsset);
      setNotice(t('brandContent.uploadSubmitted'));
      await refresh();
      onChanged();
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const currentAssignment = (asset: OneShotBrandAsset) =>
    asset.assignments.find((assignment) => assignment.entry_id === entry?.id);
  const hasScheduledUse = (asset: OneShotBrandAsset) => asset.assignments.some((assignment) =>
    assignment.status === 'waiting' || assignment.status === 'offered' || assignment.status === 'active');
  const canAssign = entry?.status === 'waiting' && entry.is_ad;

  return <View style={styles.section}>
    <View style={styles.heading}>
      <Text style={styles.title}>{t('brandContent.title')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('brandContent.refresh')}
        disabled={loading || busy || disabled} onPress={() => void refresh()} style={styles.refresh}>
        <RefreshCw size={19} color={colors.textMuted} />
      </Pressable>
    </View>
    <Text style={styles.muted}>{t('brandContent.description')}</Text>
    <View style={styles.actions}>
      <ActionButton title={t('brandContent.addPhoto')} icon={ImagePlus}
        disabled={busy || disabled} onPress={() => void pickMedia('photo')} />
      <ActionButton title={t('brandContent.addVideo')} icon={Video}
        disabled={busy || disabled} onPress={() => void pickMedia('video')} />
    </View>
    {canAssign
      ? <Text style={styles.muted}>{t('brandContent.slotReady')}</Text>
      : <Text style={styles.muted}>{t('brandContent.slotUnavailable')}</Text>}
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
    {loading && <ActivityIndicator color={colors.accent} />}
    {!loading && assets.length === 0 && <Text style={styles.muted}>{t('brandContent.empty')}</Text>}
    {assets.map((asset) => {
      const assignment = currentAssignment(asset);
      const scheduled = hasScheduledUse(asset);
      const canRetire = !scheduled && asset.status !== 'retired';
      return <View key={asset.id} style={styles.asset}>
        <View style={styles.assetHeading}>
          <Text style={styles.assetTitle}>{asset.media_type === 'video' ? t('brandContent.video') : t('brandContent.photo')}</Text>
          <Text style={styles.status}>{t(`brandContent.status.${asset.status}`)}</Text>
        </View>
        {asset.media_type === 'video' && asset.declared_duration_ms != null
          && <Text style={styles.muted}>{t('brandContent.duration', { seconds: Math.ceil(asset.declared_duration_ms / 1000) })}</Text>}
        {asset.review_note && <Text style={styles.error}>{asset.review_note}</Text>}
        {assignment && <Text style={styles.muted}>{t('brandContent.assigned', { status: t(`brandContent.queueStatus.${assignment.status}`) })}</Text>}
        <View style={styles.actions}>
          {asset.status === 'uploading' && <ActionButton title={t('brandContent.retryUpload')} icon={RefreshCw}
            disabled={busy || disabled} onPress={() => void pickMedia(asset.media_type, asset)} />}
          {asset.status === 'ready' && canAssign && (assignment
            ? <ActionButton title={t('brandContent.unassign')} icon={X} disabled={busy || disabled}
              onPress={() => void act(async () => { await assignOneShotBrandAsset(entry!.id, null); })} />
            : <ActionButton title={t('brandContent.assign')} icon={Check} disabled={busy || disabled}
              onPress={() => void act(async () => { await assignOneShotBrandAsset(entry!.id, asset.id); })} />)}
          {asset.status === 'retired'
            ? <ActionButton title={t('brandContent.retryDelete')} icon={Trash2} danger disabled={busy || disabled}
              onPress={() => void act(async () => { await deleteRetiredOneShotBrandAssetMedia(asset.storage_path); })} />
            : canRetire && (confirmDelete === asset.id
              ? <>
                <ActionButton title={t('brandContent.confirmDelete')} icon={Trash2} danger disabled={busy || disabled}
                  onPress={() => void act(async () => { await retireOneShotBrandAsset(asset.id); setConfirmDelete(null); })} />
                <ActionButton title={t('brandContent.cancel')} icon={X} disabled={busy || disabled}
                  onPress={() => setConfirmDelete(null)} />
              </>
              : <ActionButton title={t('brandContent.remove')} icon={Trash2} danger disabled={busy || disabled}
                onPress={() => setConfirmDelete(asset.id)} />)}
        </View>
      </View>;
    })}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  section: { gap: 12, paddingVertical: 18, borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.border },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.text, fontSize: 24, lineHeight: 28, fontFamily: fonts.display, flexShrink: 1 },
  refresh: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { minHeight: 44, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 2, borderRadius: 999, flexGrow: 1, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  actionText: { color: colors.text, fontSize: 13, fontFamily: fonts.bodySemiBold, flexShrink: 1, textAlign: 'center' },
  dangerAction: { borderColor: colors.danger },
  dangerText: { color: colors.danger },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },
  asset: { gap: 8, padding: 14, borderWidth: 2, borderColor: colors.border, borderRadius: 20, backgroundColor: colors.surface, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  assetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  assetTitle: { color: colors.text, fontSize: 14, fontFamily: fonts.bodySemiBold },
  status: { color: colors.accentPressed, fontSize: 12, fontFamily: fonts.bodySemiBold },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  notice: { color: colors.accentPressed, fontSize: 13, lineHeight: 19 },
}));
