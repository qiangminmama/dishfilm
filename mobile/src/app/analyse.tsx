import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { recognitionApi } from '../api/endpoints';
import { ProcessingOverlay } from '../components/ProcessingOverlay';
import { Button, Card, ErrorText, Screen, TopBar } from '../components/ui';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../lib/pickImage';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { colors, radius, space, type } from '../lib/theme';

const TIPS = [
  'Shoot from above with the whole plate in frame.',
  'Use soft daylight; avoid harsh shadows and flash.',
  'Keep sauces and garnishes visible — they help identification.',
];

export default function Analyse() {
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<'library' | 'camera' | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    if (!photo || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await recognitionApi.analyse(photo.uri, photo.mime);
      if (result.status === 'succeeded') {
        router.replace(`/recognition/${result.id}`);
      } else {
        setBusy(false);
        setError(result.error ?? t('We could not identify this dish. Try a clearer photo.'));
      }
    } catch (e) {
      setBusy(false);
      setError(messageFor(e));
    }
  }

  return (
    <Screen
      scroll
      header={<TopBar title={t('New dish film')} subtitle={t('Step 1 of 3 · Photo')} back />}
      footer={
        <Button
          title={t('Identify this dish')}
          size="lg"
          icon="sparkles"
          onPress={analyse}
          disabled={!photo || picking !== null}
        />
      }>
      <Pressable
        onPress={() => choose('library')}
        disabled={busy || picking !== null}
        accessibilityRole="button"
        accessibilityLabel={t('Choose a photo')}
        style={({ pressed }) => [styles.stage, pressed && { opacity: 0.9 }]}>
        {photo ? (
          <>
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <LinearGradient
              colors={['transparent', 'rgba(7,6,5,0.7)']}
              style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end', padding: space.lg }]}>
              <View style={styles.stageBadge}>
                <Ionicons name="checkmark-circle" size={15} color={colors.good} />
                <Text style={styles.stageBadgeText}>{t('Photo ready to analyse')}</Text>
              </View>
            </LinearGradient>
          </>
        ) : (
          <View style={styles.stageEmpty}>
            <View style={styles.stageIcon}>
              <Ionicons name="image-outline" size={30} color={colors.accent} />
            </View>
            <Text style={styles.stageTitle}>{t('Drop in your dish')}</Text>
            <Text style={styles.stageBody}>
              {t('Tap to choose a photo from your library, or use the camera below.')}
            </Text>
          </View>
        )}
      </Pressable>

      <View style={styles.sourceRow}>
        <Pressable
          onPress={() => choose('camera')}
          disabled={busy || picking !== null}
          accessibilityRole="button"
          style={({ pressed }) => [styles.source, pressed && { opacity: 0.75 }]}>
          <View style={styles.sourceIcon}>
            <Ionicons name="camera-outline" size={20} color={colors.ink} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sourceTitle}>{picking === 'camera' ? t('Opening camera…') : t('Take a photo')}</Text>
            <Text style={styles.sourceCaption}>{t('Use the camera now')}</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => choose('library')}
          disabled={busy || picking !== null}
          accessibilityRole="button"
          style={({ pressed }) => [styles.source, pressed && { opacity: 0.75 }]}>
          <View style={[styles.sourceIcon, styles.sourceIconAlt]}>
            <Ionicons name="albums-outline" size={20} color={colors.ink} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sourceTitle}>{picking === 'library' ? t('Opening photos…') : t('Photo library')}</Text>
            <Text style={styles.sourceCaption}>{t('Pick an existing shot')}</Text>
          </View>
        </Pressable>
      </View>

      <ErrorText message={error} />

      <Card style={styles.tips}>
        <View style={styles.tipsHeader}>
          <Ionicons name="bulb-outline" size={17} color={colors.gold} />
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

      <ProcessingOverlay
        visible={busy}
        title={t('Reading your dish')}
        steps={[
          t('Uploading the photo'),
          t('Spotting ingredients'),
          t('Estimating nutrition'),
          t('Writing the recipe'),
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassLine,
  },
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
  stageBody: { ...type.small, color: colors.muted, textAlign: 'center', maxWidth: 240 },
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
  sourceRow: { flexDirection: 'row', gap: space.md },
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
  tips: { gap: space.sm },
  tipsHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: 2 },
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
  tipText: { ...type.small, color: colors.muted, flex: 1 },
  disclaimer: { ...type.tiny, color: colors.faint, marginTop: space.xs, fontWeight: '500' },
});
