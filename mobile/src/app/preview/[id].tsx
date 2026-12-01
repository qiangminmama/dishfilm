import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { previewApi } from '../../api/endpoints';
import type { PreviewView } from '../../api/types';
import {
  Artwork,
  Button,
  Card,
  ErrorText,
  IconButton,
  Pill,
  ProgressBar,
  Screen,
  SectionHeader,
  Skeleton,
  Stat,
  TopBar,
} from '../../components/ui';
import { shortDate, statusMeta } from '../../lib/art';
import { messageFor } from '../../lib/errors';
import { colors, radius, space, type } from '../../lib/theme';

const POLL_MS = 3000;
const TERMINAL = new Set(['succeeded', 'failed', 'cancelled']);

export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [preview, setPreview] = useState<PreviewView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async function poll() {
    try {
      const next = await previewApi.get(id);
      setPreview(next);
      setError(null);
      if (!TERMINAL.has(next.status)) {
        timer.current = setTimeout(poll, POLL_MS);
      }
    } catch (e) {
      setError(messageFor(e));
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [load]);

  async function run(key: string, action: () => Promise<PreviewView | void>, after?: (value: PreviewView | void) => void) {
    setBusy(key);
    setError(null);
    try {
      const value = await action();
      after?.(value);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  }

  if (!preview) {
    return (
      <Screen header={<TopBar title="Your film" back />} scroll>
        {error ? <ErrorText message={error} onRetry={load} /> : null}
        <Skeleton height={240} radiusValue={radius.lg} />
        <Skeleton height={54} width="70%" />
        <Skeleton height={96} radiusValue={radius.lg} />
        <Skeleton height={140} radiusValue={radius.lg} />
      </Screen>
    );
  }

  const recipe = preview.recipe;
  const active = !TERMINAL.has(preview.status);
  const succeeded = preview.status === 'succeeded';
  const frames = preview.result?.storyboard ?? [];
  const videoUrl = preview.result?.videoUrl ?? null;
  const totalSeconds = frames.reduce((sum, frame) => sum + frame.durationSec, 0);
  const meta = statusMeta(preview.status);

  const save = () =>
    run('save', () => previewApi.setSaved(id, !preview.saved), (value) => {
      if (value) setPreview(value);
    });

  const share = async () => {
    const lines = [
      recipe.name,
      `${recipe.servings} servings · ${recipe.unit}`,
      '',
      'Ingredients',
      ...recipe.ingredients.map(
        (ingredient) =>
          `• ${ingredient.amount != null ? `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ''} ` : ''}${ingredient.name}`,
      ),
      '',
      'Method',
      ...recipe.steps.map((step, index) => `${index + 1}. ${step.text}`),
      '',
      'Made with DishFilm',
    ];
    try {
      await Share.share({
        message: videoUrl ? `${recipe.name} — made with DishFilm\n${videoUrl}` : lines.join('\n'),
        url: videoUrl ?? undefined,
      });
    } catch (e) {
      setError(messageFor(e));
    }
  };

  const remove = () =>
    Alert.alert('Delete this film?', 'The preview and its recipe will be removed from your library.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run('delete', () => previewApi.remove(id), () => router.replace('/library')),
      },
    ]);

  return (
    <Screen
      scroll
      header={
        <TopBar
          title={recipe.name}
          subtitle={`Step 3 of 3 · ${shortDate(preview.createdAt)}`}
          back
          right={
            succeeded ? (
              <IconButton
                name={preview.saved ? 'bookmark' : 'bookmark-outline'}
                tone={preview.saved ? 'accent' : 'surface'}
                label={preview.saved ? 'Remove from library' : 'Save to library'}
                onPress={save}
              />
            ) : undefined
          }
        />
      }
      footer={
        <View style={styles.footer}>
          {active ? (
            <Button
              title="Cancel rendering"
              variant="secondary"
              size="lg"
              icon="close-circle-outline"
              loading={busy === 'cancel'}
              onPress={() => run('cancel', () => previewApi.cancel(id), () => load())}
            />
          ) : succeeded ? (
            <View style={styles.footerRow}>
              <Button
                title={preview.saved ? 'Saved' : 'Save'}
                variant="secondary"
                icon={preview.saved ? 'bookmark' : 'bookmark-outline'}
                loading={busy === 'save'}
                onPress={save}
                style={styles.flex}
              />
              <Button
                title={videoUrl ? 'Share film' : 'Share recipe'}
                icon="share-outline"
                onPress={share}
                style={styles.flex}
              />
            </View>
          ) : (
            <Button title="Back to library" variant="secondary" size="lg" onPress={() => router.replace('/library')} />
          )}
        </View>
      }>
      <View style={styles.hero}>
        {videoUrl ? (
          <VideoCard url={videoUrl} />
        ) : (
          <>
            <Artwork seed={recipe.name} rounded={0} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['rgba(7,6,5,0.15)', 'rgba(7,6,5,0.7)']}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.heroCenter}>
              <View style={styles.playBadge}>
                {active ? (
                  <Text style={styles.playPct}>{preview.progress}%</Text>
                ) : (
                  <Ionicons name="film-outline" size={26} color={colors.white} />
                )}
              </View>
              <Text style={styles.heroTitle}>
                {active ? 'Rendering your film' : preview.status === 'failed' ? 'Render failed' : 'Candidate film'}
              </Text>
              <Text style={styles.heroSub}>
                {active
                  ? 'Storyboard first, then the video. You can leave this screen.'
                  : succeeded
                    ? 'Your preview is ready. Save it to keep it in the library.'
                    : 'This preview did not finish.'}
              </Text>
            </View>
          </>
        )}
        <View style={styles.heroStatus}>
          <Pill text={meta.label} tone={meta.tone} />
        </View>
      </View>

      {active ? (
        <Card style={styles.progressCard}>
          <View style={styles.progressTop}>
            <Text style={styles.cardTitle}>In the studio</Text>
            <Text style={styles.progressValue}>{preview.progress}%</Text>
          </View>
          <ProgressBar value={preview.progress} height={8} />
          <Text style={styles.cardCaption}>
            {preview.status === 'queued'
              ? 'Queued behind other renders. We will start as soon as a slot opens.'
              : 'Writing scenes, shots and narration. This usually finishes in a minute or two.'}
          </Text>
        </Card>
      ) : null}

      {preview.status === 'failed' ? (
        <Card style={styles.failureCard}>
          <View style={styles.failureRow}>
            <Ionicons name="alert-circle" size={20} color={colors.bad} />
            <Text style={styles.failureTitle}>Preview could not be made</Text>
          </View>
          <Text style={styles.cardCaption}>
            {preview.error ?? 'Something went wrong while rendering. Your monthly allowance was refunded.'}
          </Text>
        </Card>
      ) : null}

      {preview.status === 'cancelled' ? (
        <Card style={styles.progressCard}>
          <Text style={styles.cardTitle}>Rendering cancelled</Text>
          <Text style={styles.cardCaption}>Your monthly preview allowance was refunded. You can start again any time.</Text>
        </Card>
      ) : null}

      {preview.result?.note ? (
        <Card style={styles.noteCard}>
          <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
          <Text style={styles.cardCaption}>{preview.result.note}</Text>
        </Card>
      ) : null}

      <View style={styles.recipeHero}>
        <Artwork seed={recipe.name} size={54} rounded={16} />
        <View style={styles.flex}>
          <Text style={styles.recipeTitle} numberOfLines={2}>
            {recipe.name}
          </Text>
          <Text style={styles.cardCaption}>
            {recipe.servings} servings · {recipe.unit} · {recipe.ingredients.length} ingredients
          </Text>
        </View>
      </View>

      {recipe.nutrition ? (
        <Card style={styles.nutrition}>
          <View style={styles.statRow}>
            <Stat value={Math.round(recipe.nutrition.kcal)} unit="kcal" label="Energy" />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.proteinG)} unit="g" label="Protein" />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.fatG)} unit="g" label="Fat" />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.carbsG)} unit="g" label="Carbs" />
          </View>
          <Text style={styles.cardCaption}>Estimated per serving, not a lab measurement.</Text>
        </Card>
      ) : null}

      {frames.length > 0 ? (
        <>
          <SectionHeader
            title="Storyboard"
            caption={`${frames.length} scenes · about ${Math.max(1, Math.round(totalSeconds / 60))} min`}
          />
          <Card style={styles.timeline}>
            {frames.map((frame, index) => (
              <View key={frame.index} style={[styles.frame, index === 0 && { paddingTop: 0, borderTopWidth: 0 }]}>
                <View style={styles.frameArtWrap}>
                  <Artwork seed={`${recipe.name}-${frame.index}`} size={52} rounded={14} showEmoji={false} />
                  <Text style={styles.frameIndex}>{frame.index + 1}</Text>
                </View>
                <View style={styles.flex}>
                  <View style={styles.frameTop}>
                    <Text style={styles.frameTitle} numberOfLines={2}>
                      {frame.caption}
                    </Text>
                    <Text style={styles.frameDuration}>{frame.durationSec}s</Text>
                  </View>
                  <Text style={styles.cardCaption}>{frame.detail}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Ingredients" caption={recipe.unit} />
      <Card style={styles.card}>
        {recipe.ingredients.map((ingredient, index) => (
          <View key={`${ingredient.name}-${index}`} style={styles.ingredientRow}>
            <View style={styles.ingredientDot} />
            <Text style={styles.ingredientName}>{ingredient.name}</Text>
            {ingredient.amount != null ? (
              <Text style={styles.ingredientAmount}>
                {ingredient.amount}
                {ingredient.unit ? ` ${ingredient.unit}` : ''}
              </Text>
            ) : null}
          </View>
        ))}
      </Card>

      {recipe.steps.length > 0 ? (
        <>
          <SectionHeader title="Method" caption={`${recipe.steps.length} steps`} />
          <Card style={styles.card}>
            {recipe.steps.map((step, index) => (
              <View key={`${step.title}-${index}`} style={styles.stepRow}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.flex}>
                  {step.title ? <Text style={styles.stepTitle}>{step.title}</Text> : null}
                  <Text style={styles.cardCaption}>{step.text}</Text>
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <ErrorText message={error} />

      <Pressable
        onPress={remove}
        disabled={busy !== null}
        accessibilityRole="button"
        style={({ pressed }) => [styles.deleteRow, pressed && { opacity: 0.6 }]}>
        <Ionicons name="trash-outline" size={17} color={colors.bad} />
        <Text style={styles.deleteText}>{busy === 'delete' ? 'Deleting…' : 'Delete this film'}</Text>
      </Pressable>
    </Screen>
  );
}

function VideoCard({ url }: { url: string }) {
  const player = useVideoPlayer(url, (instance) => {
    instance.loop = true;
  });

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls
      fullscreenOptions={{ enable: true }}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  footer: { gap: space.xs },
  footerRow: { flexDirection: 'row', gap: space.md },
  hero: {
    height: 244,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCenter: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl },
  playBadge: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(11,10,9,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(248,243,236,0.28)',
    marginBottom: space.sm,
  },
  playPct: { ...type.heading, color: colors.white },
  heroTitle: { ...type.heading, color: colors.white, textAlign: 'center' },
  heroSub: { ...type.small, color: colors.inkDim, textAlign: 'center', maxWidth: 290 },
  heroStatus: { position: 'absolute', top: space.md, left: space.md },
  progressCard: { gap: space.md },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressValue: { ...type.subheading, color: colors.accent },
  cardTitle: { ...type.heading, color: colors.ink },
  cardCaption: { ...type.small, color: colors.muted },
  failureCard: { gap: space.sm, borderColor: 'rgba(255,111,97,0.4)' },
  failureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  failureTitle: { ...type.bodyStrong, color: colors.bad },
  noteCard: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  recipeHero: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  recipeTitle: { ...type.title, color: colors.ink },
  nutrition: { gap: space.md },
  statRow: { flexDirection: 'row', alignItems: 'center' },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: colors.line, marginHorizontal: space.sm },
  timeline: { gap: 0 },
  frame: {
    flexDirection: 'row',
    gap: space.md,
    paddingTop: space.md,
    marginTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  frameArtWrap: { width: 52, height: 52 },
  frameIndex: {
    position: 'absolute',
    left: 4,
    bottom: 3,
    ...type.tiny,
    color: colors.white,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
  frameTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  frameTitle: { ...type.bodyStrong, color: colors.ink, flex: 1 },
  frameDuration: { ...type.tiny, color: colors.accent, fontWeight: '700' },
  card: { gap: space.md },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ingredientDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent },
  ingredientName: { ...type.body, color: colors.inkDim, flex: 1 },
  ingredientAmount: { ...type.smallStrong, color: colors.muted },
  stepRow: { flexDirection: 'row', gap: space.md },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  stepNumberText: { ...type.tiny, color: colors.accent },
  stepTitle: { ...type.bodyStrong, color: colors.ink, marginBottom: 2 },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingVertical: space.md,
  },
  deleteText: { ...type.smallStrong, color: colors.bad },
});
