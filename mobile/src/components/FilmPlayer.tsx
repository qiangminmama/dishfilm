import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useEvent } from 'expo';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { t, useI18n } from '../lib/i18n';
import { colors, radius, space, type } from '../lib/theme';

/**
 * The real DishFilm player. It plays the generated film when the backend has a
 * video URL, and otherwise falls back to a bundled sample film so the preview
 * screen never shows a dead player. The sample is clearly labelled so nobody
 * mistakes it for the user's own render.
 */
export function FilmPlayer({
  url,
  sample = false,
  rounded = radius.lg,
  autoPlay = true,
  showBadge = true,
  poster,
  contentFit = 'cover',
}: {
  url?: string | null;
  sample?: boolean;
  rounded?: number;
  autoPlay?: boolean;
  showBadge?: boolean;
  /** Shown under the video until the first frame arrives, so the stage is never blank. */
  poster?: ReactNode;
  contentFit?: 'cover' | 'contain';
}) {
  const { lang } = useI18n();
  const source = useMemo(() => {
    if (url) return { uri: url, useCaching: true };
    return lang === 'zh'
      ? require('../../assets/sample-film-zh.mp4')
      : require('../../assets/sample-film-en.mp4');
  }, [url, lang]);

  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = false;
    instance.volume = 1;
    instance.audioMixingMode = 'doNotMix';
    instance.timeUpdateEventInterval = 0.25;
    if (autoPlay) instance.play();
  });

  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [firstFrame, setFirstFrame] = useState(false);
  const [started, setStarted] = useState(false);
  const failed = status === 'error';
  // Treat a ready player as loaded too: autoplay can be blocked (web, Low Power
  // Mode), and then no first frame arrives until the viewer taps play.
  const ready = firstFrame || status === 'readyToPlay';
  const isSample = !url && sample;

  // Keep the poster up until playback actually starts; a paused video at 0 can
  // render a blank first frame and make the stage look broken.
  useEffect(() => {
    const subscription = player.addListener('playingChange', ({ isPlaying: playing }) => {
      if (playing) setStarted(true);
    });
    return () => subscription.remove();
  }, [player]);

  const toggle = () => {
    if (player.playing) player.pause();
    else player.play();
  };

  return (
    <View style={[styles.root, { borderRadius: rounded }]}>
      {poster ?? (
        !url ? (
          <Image source={require('../../assets/sample-poster.jpg')} style={StyleSheet.absoluteFill} contentFit={contentFit} />
        ) : null
      )}
      <VideoView
        player={player}
        style={[StyleSheet.absoluteFill, { opacity: started ? 1 : 0 }]}
        contentFit={contentFit}
        nativeControls
        fullscreenOptions={{ enable: true }}
        onFirstFrameRender={() => setFirstFrame(true)}
      />

      {!ready && !failed ? (
        <View style={styles.overlay}>
          <ActivityIndicator color={colors.white} />
          <Text style={styles.hint}>{t('Loading film…')}</Text>
        </View>
      ) : null}

      {failed ? (
        <View style={styles.overlay}>
          <Ionicons name="videocam-off-outline" size={28} color={colors.white} />
          <Text style={styles.title}>{t('Video could not play')}</Text>
          <Text style={styles.hint}>{t('Check your connection and try again.')}</Text>
        </View>
      ) : null}

      {ready && !failed && !isPlaying ? (
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={t('Play film')}
          style={styles.centerPlay}>
          <Ionicons name="play" size={28} color={colors.white} />
        </Pressable>
      ) : null}

      <View pointerEvents="none" style={styles.badgeRow}>
        {showBadge ? (
          <View style={[styles.badge, isSample && styles.badgeSample]}>
            <Ionicons
              name={isSample ? 'film-outline' : 'sparkles'}
              size={11}
              color={isSample ? colors.gold : colors.accent}
            />
            <Text style={[styles.badgeText, isSample && { color: colors.gold }]}>
              {isSample ? t('Sample film') : t('AI film')}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
    backgroundColor: 'rgba(7,6,5,0.58)',
  },
  title: { ...type.bodyStrong, color: colors.white, textAlign: 'center' },
  hint: { ...type.small, color: colors.inkDim, textAlign: 'center' },
  centerPlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -30,
    marginLeft: -30,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,6,5,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.4)',
    paddingLeft: 3,
  },
  badgeRow: { position: 'absolute', top: space.md, left: space.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(7,6,5,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  badgeSample: { borderColor: 'rgba(245,199,126,0.5)' },
  badgeText: { ...type.tiny, color: colors.accent },
});
