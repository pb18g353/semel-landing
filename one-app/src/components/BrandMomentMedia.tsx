import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useTranslation } from 'react-i18next';
import { getOneShotPhotoUrl, oneShotErrorMessage, OneShotBrandBroadcast } from '../lib/oneShot';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';

function BrandVideo({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const styles = getStyles(useTheme().colors);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const player = useVideoPlayer(uri, (video) => {
    video.loop = false;
    video.muted = true;
    video.play();
  });

  function toggleMute() {
    const next = !muted;
    player.muted = next;
    setMuted(next);
  }

  function togglePlayback() {
    if (playing) player.pause();
    else player.play();
    setPlaying(!playing);
  }

  return <View style={styles.videoFrame}>
    <VideoView player={player} nativeControls={false} allowsPictureInPicture={false}
      contentFit="contain" style={styles.video} />
    <View style={styles.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel={playing ? t('brandContent.pause') : t('brandContent.play')}
        onPress={togglePlayback} style={styles.control}>
        {playing ? <Pause size={19} color="#FFFFFF" /> : <Play size={19} color="#FFFFFF" />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={muted ? t('brandContent.unmute') : t('brandContent.mute')}
        accessibilityState={{ selected: !muted }} onPress={toggleMute} style={styles.control}>
        {muted ? <VolumeX size={19} color="#FFFFFF" /> : <Volume2 size={19} color="#FFFFFF" />}
      </Pressable>
    </View>
  </View>;
}

export default function BrandMomentMedia({ broadcast }: { broadcast: OneShotBrandBroadcast }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const media = await getOneShotPhotoUrl(broadcast.storage_path);
        if (alive) { setUrl(media.signedUrl); setError(null); }
      } catch (failure) {
        if (alive) { setUrl(null); setError(oneShotErrorMessage(failure)); }
      }
    };
    setUrl(null);
    setError(null);
    void load();
    return () => { alive = false; };
  }, [broadcast.storage_path]);

  return <View style={styles.container}>
    <Text style={styles.label}>{t('brandContent.liveLabel')}</Text>
    {url && broadcast.media_type === 'video'
      ? <BrandVideo key={broadcast.id} uri={url} />
      : url ? <Image source={{ uri: url }} accessibilityLabel={t('brandContent.liveLabel')} resizeMode="contain" style={styles.photo} />
        : error ? <Text accessibilityRole="alert" style={styles.error}>{t('brandContent.mediaUnavailable')}</Text>
          : <View style={styles.loading}><ActivityIndicator color={colors.accent} /></View>}
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  container: { gap: 10 },
  label: { color: colors.accentPressed, fontSize: 12, fontFamily: fonts.bodyBold },
  photo: { width: '100%', aspectRatio: 1.15, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 2, borderColor: colors.border },
  videoFrame: { width: '100%', maxWidth: 360, aspectRatio: 9 / 16, alignSelf: 'center', backgroundColor: '#101114', borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: colors.border },
  video: { width: '100%', height: '100%' },
  controls: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row', justifyContent: 'space-between' },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.62)' },
  loading: { width: '100%', aspectRatio: 1.15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
}));
