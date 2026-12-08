import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { recognitionApi } from '../api/endpoints';
import { Button, Card, ErrorText, Screen, TopBar } from '../components/ui';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../lib/pickImage';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { savePendingRecognition } from '../lib/pendingRecognition';
import { useResponsive } from '../lib/responsive';
import { colors, radius, space, type } from '../lib/theme';

const TIPS = [
  'Shoot from above with the whole plate in frame.',
  'Use soft daylight; avoid harsh shadows and flash.',
  'Keep sauces and garnishes visible — they help identification.',
];

export default function Analyse() {
  const { isTablet, isCompact, short } = useResponsive();
  const [mode, setMode] = useState<'dish' | 'fridge'>('dish');
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<'library' | 'camera' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoIn] = useState(() => new Animated.Value(0));
  const [scan] = useState(() => new Animated.Value(0));
  const [sweep] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!photo) return;
    photoIn.setValue(0);
    Animated.spring(photoIn, {
      toValue: 1,
      damping: 16,
      stiffness: 150,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [photo, photoIn]);

  useEffect(() => {
    if (!busy) {
      scan.stopAnimation();
      sweep.stopAnimation();
      return;
    }
    scan.setValue(0);
    sweep.setValue(0);
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scan, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(scan, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    const sweepLoop = Animated.loop(
      Animated.timing(sweep, { toValue: 1, duration: 1400, useNativeDriver: true }),
    );
    scanLoop.start();
    sweepLoop.start();
    return () => {
      scanLoop.stop();
      sweepLoop.stop();
    };
  }, [busy, scan, sweep]);

  async function choose(source: 'library' | 'camera') {
    if (picking || busy) return;
    setPicking(source);
    setError(null);
    try {
      const picked = source === 'library' ? await pickFromLibrary() : await pickFromCamera();
      if (picked) setPhoto(picked);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setPicking(null);
    }
  }

  async function analyse() {
    if (!photo) return;
    if (mode === 'fridge') {
      router.push({
        pathname: '/fridge/scan',
        params: { photoUri: photo.uri, photoMime: photo.mime, auto: '1' },
      });
      return;
    }
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const queued = await recognitionApi.start(photo.uri, photo.mime);
      await savePendingRecognition(queued.id);
      router.replace(`/recognition/${queued.id}`);
    } catch (e) {
      setBusy(false);
      setError(messageFor(e));
    }
  }

  const stage = (
    <Pressable
      onPress={() => choose('library')}
      disabled={busy || picking !== null}
      accessibilityRole="button"
      accessibilityLabel={t('Choose a photo')}
      style={({ pressed }) => [
        styles.stage,
        isTablet && styles.stageTablet,
        isCompact && styles.stageCompact,
        pressed && styles.stagePressed,
      ]}>
      {photo ? (
        <>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: photoIn,
                transform: [
                  {
                    scale: photoIn.interpolate({ inputRange: [0, 1], outputRange: [1.045, 1] }),
                  },
                ],
              },
            ]}>
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
          </Animated.View>
          {busy ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.scanLine,
                {
                  opacity: scan.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [0, short ? 210 : 300] }) },
                  ],
                },
              ]}
            />
          ) : null}
          <LinearGradient
            colors={['transparent', 'rgba(7,6,5,0.74)']}
            style={[StyleSheet.absoluteFill, styles.stageFooter]}>
            <View style={styles.stageBadge}>
              <Ionicons name="checkmark-circle" size={15} color={colors.good} />
              <Text style={styles.stageBadgeText}>{t('Photo ready to analyse')}</Text>
            </View>
            <View style={styles.swapBadge}>
              <Ionicons name="swap-horizontal" size={14} color={colors.ink} />
              <Text style={styles.swapText}>{t('Change')}</Text>
            </View>
          </LinearGradient>
        </>
      ) : (
        <View style={styles.stageEmpty}>
          <View style={styles.stageIcon}>
            <Ionicons name="image-outline" size={30} color={colors.accent} />
          </View>
          <Text style={styles.stageTitle}>{mode === 'fridge' ? t('Drop in a food photo') : t('Drop in your dish')}</Text>
          <Text style={styles.stageBody}>
            {mode === 'fridge'
              ? t('Fridge shelf, pantry or ingredients — we will list what we see.')
              : t('Tap to choose a photo from your library, or use the camera below.')}
          </Text>
        </View>
      )}
    </Pressable>
  );

  const sources = (
    <View style={[styles.sourceRow, isCompact && styles.sourceColumn]}>
      <Pressable
        onPress={() => choose('camera')}
        disabled={busy || picking !== null}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.source,
          pressed && styles.sourcePressed,
          busy && styles.sourceDisabled,
        ]}>
        <View style={styles.sourceIcon}>
          <Ionicons name="camera-outline" size={20} color={colors.ink} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.sourceTitle}>{picking === 'camera' ? t('Opening camera…') : t('Take a photo')}</Text>
          <Text style={styles.sourceCaption}>{t('Use the camera now')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </Pressable>
      <Pressable
        onPress={() => choose('library')}
        disabled={busy || picking !== null}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.source,
          pressed && styles.sourcePressed,
          busy && styles.sourceDisabled,
        ]}>
        <View style={[styles.sourceIcon, styles.sourceIconAlt]}>
          <Ionicons name="albums-outline" size={20} color={colors.ink} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.sourceTitle}>{picking === 'library' ? t('Opening photos…') : t('Photo library')}</Text>
          <Text style={styles.sourceCaption}>{t('Pick an existing shot')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.faint} />
      </Pressable>
    </View>
  );

  const tips = (
    <Card style={styles.tips}>
      <View style={styles.tipsHeader}>
        <View style={styles.tipsIcon}>
          <Ionicons name="bulb-outline" size={16} color={colors.gold} />
        </View>
        <Text style={styles.tipsTitle}>{t('For the cleanest read')}</Text>
      </View>
      {TIPS.map((tip, index) => (
        <View key={tip} style={styles.tipRow}>
          <Text style={styles.tipNumber}>{index + 1}</Text>
          <Text style={styles.tipText}>{t(tip)}</Text>
        </View>
      ))}
      <Text style={styles.disclaimer}>
        {t('Nutrition is estimated from the photo and is not a lab measurement.')}
      </Text>
    </Card>
  );

  return (
    <Screen
      scroll
      header={<TopBar title={t('New dish film')} subtitle={mode === 'fridge' ? t('Food scan') : t('Step 1 of 3 · Photo')} back />}
      footer={
        <Button
          title={
            mode === 'fridge'
              ? t('Scan food contents')
              : busy
                ? t('Analysing your dish…')
                : t('Identify this dish')
          }
          size="lg"
          icon={mode === 'fridge' ? 'snow-outline' : busy ? 'hourglass-outline' : 'sparkles'}
          onPress={analyse}
          loading={mode === 'dish' && busy}
          disabled={!photo || picking !== null || (mode === 'dish' && busy)}
        />
      }>
      <View style={styles.modeSwitch}>
        <Pressable
          onPress={() => {
            setMode('dish');
            setError(null);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'dish' }}
          style={({ pressed }) => [
            styles.modeButton,
            mode === 'dish' && styles.modeButtonOn,
            pressed && styles.modeButtonPressed,
          ]}>
          <Ionicons name="restaurant-outline" size={18} color={mode === 'dish' ? '#1A0E09' : colors.ink} />
          <View style={styles.flex}>
            <Text style={[styles.modeTitle, mode === 'dish' && styles.modeTitleOn]}>{t('Dish')}</Text>
            <Text style={[styles.modeCaption, mode === 'dish' && styles.modeCaptionOn]}>
              {t('One dish, ingredients and steps.')}
            </Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => {
            setMode('fridge');
            setError(null);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'fridge' }}
          style={({ pressed }) => [
            styles.modeButton,
            mode === 'fridge' && styles.modeButtonOn,
            pressed && styles.modeButtonPressed,
          ]}>
          <Ionicons name="snow-outline" size={18} color={mode === 'fridge' ? '#1A0E09' : colors.ink} />
          <View style={styles.flex}>
            <Text style={[styles.modeTitle, mode === 'fridge' && styles.modeTitleOn]}>{t('Fridge contents')}</Text>
            <Text style={[styles.modeCaption, mode === 'fridge' && styles.modeCaptionOn]}>
              {t('Read every food item in a fridge, pantry or ingredients photo.')}
            </Text>
          </View>
        </Pressable>
      </View>
      {busy ? (
        <View style={styles.backgroundCard}>
          <View style={styles.backgroundCardIcon}>
            <ActivityIndicator color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.backgroundTitle}>{t('Starting recognition…')}</Text>
            <Text style={styles.backgroundBody}>
              {t('The job keeps running on the server even if you leave this screen.')}
            </Text>
            <View style={styles.inlineTrack}>
              <Animated.View
                style={[
                  styles.inlineFill,
                  {
                    transform: [
                      {
                        translateX: sweep.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-90, 300],
                        }),
                      },
                    ],
                  },
                ]}
              />
            </View>
          </View>
        </View>
      ) : null}

      <View style={[styles.layout, isTablet && styles.layoutTablet]}>
        <View style={[styles.column, isTablet && styles.columnMain]}>
          {stage}
          {sources}
          <ErrorText message={error} />
        </View>
        <View style={[styles.column, isTablet && styles.columnSide]}>{tips}</View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modeSwitch: { width: '100%', flexDirection: 'row', gap: space.sm },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
  },
  modeButtonOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  modeButtonPressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  modeTitle: { ...type.smallStrong, color: colors.ink },
  modeTitleOn: { color: '#1A0E09' },
  modeCaption: { ...type.tiny, color: colors.muted, lineHeight: 16, marginTop: 2 },
  modeCaptionOn: { color: 'rgba(26,14,9,0.72)' },
  layout: { width: '100%', gap: space.lg },
  layoutTablet: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  column: { width: '100%', gap: space.lg },
  columnMain: { flex: 1.18, minWidth: 0 },
  columnSide: { flex: 0.82, minWidth: 0, paddingTop: 2 },
  stage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassLine,
    maxHeight: 460,
  },
  stageTablet: { aspectRatio: 1.18, maxHeight: 520 },
  stageCompact: { aspectRatio: 1.05 },
  stagePressed: { opacity: 0.94, transform: [{ scale: 0.995 }] },
  stageEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    padding: space.xl,
    backgroundColor: colors.glass,
  },
  stageIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.35)',
    marginBottom: space.sm,
  },
  stageTitle: { ...type.heading, color: colors.ink },
  stageBody: { ...type.small, color: colors.muted, textAlign: 'center', maxWidth: 260, lineHeight: 20 },
  stageFooter: { justifyContent: 'flex-end', padding: space.lg, gap: space.sm },
  stageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(11,10,9,0.72)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stageBadgeText: { ...type.tiny, color: colors.ink },
  swapBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(11,10,9,0.62)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  swapText: { ...type.tiny, color: colors.ink },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  sourceRow: { flexDirection: 'row', gap: space.md },
  sourceColumn: { flexDirection: 'column' },
  source: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.glass,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.md,
  },
  sourcePressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  sourceDisabled: { opacity: 0.55 },
  sourceIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  sourceIconAlt: { backgroundColor: 'rgba(169,183,139,0.14)' },
  sourceTitle: { ...type.smallStrong, color: colors.ink },
  sourceCaption: { ...type.tiny, color: colors.faint, fontWeight: '500' },
  backgroundCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.35)',
    backgroundColor: 'rgba(255,122,69,0.10)',
    padding: space.md,
  },
  backgroundCardPressed: { opacity: 0.78 },
  backgroundCardIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,122,69,0.14)',
  },
  backgroundTitle: { ...type.smallStrong, color: colors.ink },
  backgroundBody: { ...type.tiny, color: colors.muted, marginTop: 2, lineHeight: 17 },
  inlineTrack: {
    height: 3,
    width: '100%',
    marginTop: space.sm,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  inlineFill: {
    width: 90,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  tips: { gap: space.sm },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 2 },
  tipsIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldSoft,
  },
  tipsTitle: { ...type.bodyStrong, color: colors.ink },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  tipNumber: {
    ...type.tiny,
    color: colors.accent,
    width: 16,
    height: 16,
    borderRadius: 8,
    textAlign: 'center',
    lineHeight: 16,
    backgroundColor: colors.accentSoft,
    overflow: 'hidden',
  },
  tipText: { ...type.small, color: colors.muted, flex: 1, lineHeight: 20 },
  disclaimer: { ...type.tiny, color: colors.faint, marginTop: space.xs, fontWeight: '500', lineHeight: 17 },
});
