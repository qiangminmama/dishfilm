import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEvent } from 'expo';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { previewApi } from '../../api/endpoints';
import type { PreviewView, ProductionPlan, StoryFrame } from '../../api/types';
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
import { t } from '../../lib/i18n';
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
      <Screen header={<TopBar title={t('Your film')} back />} scroll>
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
    Alert.alert(t('Delete this film?'), t('The preview and its recipe will be removed from your library.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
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
          subtitle={t('Step 3 of 3 · {date}', { date: shortDate(preview.createdAt) })}
          back
          right={
            succeeded ? (
              <IconButton
                name={preview.saved ? 'bookmark' : 'bookmark-outline'}
                tone={preview.saved ? 'accent' : 'surface'}
                label={preview.saved ? t('Remove from library') : t('Save to library')}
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
              title={t('Cancel rendering')}
              variant="secondary"
              size="lg"
              icon="close-circle-outline"
              loading={busy === 'cancel'}
              onPress={() => run('cancel', () => previewApi.cancel(id), () => load())}
            />
          ) : succeeded ? (
            <View style={styles.footerRow}>
              <Button
                title={preview.saved ? t('Saved') : t('Save')}
                variant="secondary"
                icon={preview.saved ? 'bookmark' : 'bookmark-outline'}
                loading={busy === 'save'}
                onPress={save}
                style={styles.flex}
              />
              <Button
                title={videoUrl ? t('Share film') : t('Share recipe')}
                icon="share-outline"
                onPress={share}
                style={styles.flex}
              />
            </View>
          ) : (
            <Button title={t('Back to library')} variant="secondary" size="lg" onPress={() => router.replace('/library')} />
          )}
        </View>
      }>
      <View style={styles.hero}>
        {videoUrl ? (
          <VideoCard url={videoUrl} />
        ) : succeeded && frames.length > 0 ? (
          <StoryboardPlayer frames={frames} seed={recipe.name} />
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
                {active ? t('Rendering your film') : preview.status === 'failed' ? t('Render failed') : t('Candidate film')}
              </Text>
              <Text style={styles.heroSub}>
                {active
                  ? t('Storyboard first, then the video. You can leave this screen.')
                  : succeeded
                    ? t('Your preview is ready. Save it to keep it in the library.')
                    : t('This preview did not finish.')}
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
            <Text style={styles.cardTitle}>{t('In the studio')}</Text>
            <Text style={styles.progressValue}>{preview.progress}%</Text>
          </View>
          <ProgressBar value={preview.progress} height={8} />
          <Text style={styles.cardCaption}>
            {preview.status === 'queued'
              ? t('Queued behind other renders. We will start as soon as a slot opens.')
              : t('Writing scenes, shots and narration. This usually finishes in a minute or two.')}
          </Text>
        </Card>
      ) : null}

      {preview.status === 'failed' ? (
        <Card style={styles.failureCard}>
          <View style={styles.failureRow}>
            <Ionicons name="alert-circle" size={20} color={colors.bad} />
            <Text style={styles.failureTitle}>{t('Preview could not be made')}</Text>
          </View>
          <Text style={styles.cardCaption}>
            {preview.error ?? t('Something went wrong while rendering. Your monthly allowance was refunded.')}
          </Text>
        </Card>
      ) : null}

      {preview.status === 'cancelled' ? (
        <Card style={styles.progressCard}>
          <Text style={styles.cardTitle}>{t('Rendering cancelled')}</Text>
          <Text style={styles.cardCaption}>
            {t('Your monthly preview allowance was refunded. You can start again any time.')}
          </Text>
        </Card>
      ) : null}

      {preview.result?.note ? (
        <Card style={styles.noteCard}>
          <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
          <View style={styles.flex}>
            <Text style={styles.noteTitle}>{t('Storyboard mode')}</Text>
            <Text style={styles.cardCaption}>{t(preview.result.note)}</Text>
          </View>
        </Card>
      ) : null}

      {preview.plan && !active ? (
        <ScriptCard
          plan={preview.plan}
          template={/demo/i.test(preview.result?.note ?? '')}
          hasVideo={Boolean(videoUrl)}
        />
      ) : null}

      <View style={styles.recipeHero}>
        <Artwork seed={recipe.name} size={54} rounded={16} />
        <View style={styles.flex}>
          <Text style={styles.recipeTitle} numberOfLines={2}>
            {recipe.name}
          </Text>
          <Text style={styles.cardCaption}>
            {t('{servings} servings · {unit} · {count} ingredients', {
              servings: recipe.servings,
              unit: t(recipe.unit),
              count: recipe.ingredients.length,
            })}
          </Text>
        </View>
      </View>

      {recipe.nutrition ? (
        <Card style={styles.nutrition}>
          <View style={styles.statRow}>
            <Stat value={Math.round(recipe.nutrition.kcal)} unit="kcal" label={t('Energy')} />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.proteinG)} unit="g" label={t('Protein')} />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.fatG)} unit="g" label={t('Fat')} />
            <View style={styles.statDivider} />
            <Stat value={Math.round(recipe.nutrition.carbsG)} unit="g" label={t('Carbs')} />
          </View>
          <Text style={styles.cardCaption}>{t('Estimated per serving, not a lab measurement.')}</Text>
        </Card>
      ) : null}

      {frames.length > 0 ? (
        <>
          <SectionHeader
            title={t('Storyboard')}
            caption={t('{scenes} scenes · about {minutes} min', {
              scenes: frames.length,
              minutes: Math.max(1, Math.round(totalSeconds / 60)),
            })}
          />
          <Card style={styles.timeline}>
            {frames.map((frame, index) => (
              <View key={frame.index} style={[styles.frame, index === 0 && { paddingTop: 0, borderTopWidth: 0 }]}>
                <View style={styles.frameArtWrap}>
                  <Artwork seed={`${recipe.name}-${frame.index}`} size={52} rounded={14} showEmoji={false} />
                  <Text style={styles.frameIndex}>{index + 1}</Text>
                </View>
                <View style={styles.flex}>
                  <View style={styles.frameTop}>
                    <Text style={styles.frameTitle} numberOfLines={2}>
                      {frame.caption}
                    </Text>
                    <Text style={styles.frameDuration}>{frame.durationSec}s</Text>
                  </View>
                  {frame.detail?.trim() && frame.detail.trim() !== frame.caption.trim() ? (
                    <Text style={styles.cardCaption}>{frame.detail}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionHeader title={t('Ingredients')} caption={t(recipe.unit)} />
      <Card style={styles.card}>
        {recipe.ingredients.map((ingredient, index) => (
          <View key={`${ingredient.name}-${index}`} style={styles.ingredientRow}>
            <View style={styles.ingredientDot} />
            <Text style={styles.ingredientName}>{ingredient.name}</Text>
            {ingredient.amount != null ? (
              <Text style={styles.ingredientAmount}>
                {ingredient.amount}
                {ingredient.unit ? ` ${t(ingredient.unit)}` : ''}
              </Text>
            ) : null}
          </View>
        ))}
      </Card>

      {recipe.steps.length > 0 ? (
        <>
          <SectionHeader title={t('Method')} caption={t('{n} steps', { n: recipe.steps.length })} />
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
        <Text style={styles.deleteText}>{busy === 'delete' ? t('Deleting…') : t('Delete this film')}</Text>
      </Pressable>
    </Screen>
  );
}

function StoryboardPlayer({ frames, seed }: { frames: StoryFrame[]; seed: string }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const frame = frames[index];
  const durationSec = Math.max(2, frame?.durationSec ?? 3);
  const detail = frame?.detail?.trim() && frame.detail.trim() !== frame.caption.trim() ? frame.detail : null;

  useEffect(() => {
    if (!playing || !frame) return;
    const duration = durationSec * 1000;
    const started = Date.now();
    const timer = setInterval(() => {
      const ratio = (Date.now() - started) / duration;
      if (ratio >= 1) {
        setIndex((current) => (current + 1) % frames.length);
        setProgress(0);
      } else {
        setProgress(ratio);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [playing, index, frame, frames.length, durationSec]);

  if (!frame) return null;

  // Slow push-in per shot so the storyboard reads as motion, not a still card.
  const scale = 1.04 + progress * 0.1;
  const drift = (progress - 0.5) * 14;

  return (
    <Pressable
      onPress={() => setPlaying((value) => !value)}
      accessibilityRole="button"
      accessibilityLabel={playing ? t('Pause preview') : t('Play preview')}
      style={StyleSheet.absoluteFill}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { transform: [{ scale }, { translateX: drift }] },
        ]}>
        <Artwork
          seed={`${seed}-${frame.index}`}
          rounded={0}
          emojiSize={104}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <LinearGradient
        colors={['rgba(7,6,5,0.1)', 'rgba(7,6,5,0.55)', 'rgba(7,6,5,0.94)']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.playerTop}>
        <View style={styles.playerBadge}>
          <Ionicons name={playing ? 'film' : 'pause'} size={12} color={colors.white} />
          <Text style={styles.playerBadgeText}>{t('Storyboard preview')}</Text>
        </View>
      </View>
      <View style={styles.playerBottom}>
        <Text style={styles.playerCaption} numberOfLines={2}>
          {frame.caption}
        </Text>
        {detail ? (
          <Text style={styles.playerDetail} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
        <View style={styles.playerControls}>
          <Ionicons name={playing ? 'pause' : 'play'} size={16} color={colors.white} />
          <View style={styles.playerTrack}>
            <View style={[styles.playerFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={styles.playerTime}>
            {index + 1}/{frames.length}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function VideoCard({ url }: { url: string }) {
  const source = useMemo(() => ({ uri: url, useCaching: true }), [url]);
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.play();
  });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const [ready, setReady] = useState(false);
  const failed = status === 'error';

  const retry = () => {
    setReady(false);
    player.replaceAsync(source).then(() => player.play()).catch(() => {});
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls
        fullscreenOptions={{ enable: true }}
        onFirstFrameRender={() => setReady(true)}
      />
      {!ready && !failed ? (
        <View style={styles.videoOverlay}>
          <ActivityIndicator color={colors.white} />
          <Text style={styles.videoHint}>{t('Loading video…')}</Text>
        </View>
      ) : null}
      {failed ? (
        <View style={styles.videoOverlay}>
          <Ionicons name="videocam-off-outline" size={26} color={colors.white} />
          <Text style={styles.videoTitle}>{t('Video could not play')}</Text>
          <Text style={styles.videoHint}>{t('Check your connection and try again.')}</Text>
          <Pressable onPress={retry} accessibilityRole="button" style={styles.videoRetry}>
            <Text style={styles.videoRetryText}>{t('Try again')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function ScriptCard({
  plan,
  template,
  hasVideo,
}: {
  plan: ProductionPlan;
  template: boolean;
  hasVideo: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const scenes = plan.scenes ?? [];

  return (
    <Card style={styles.scriptCard}>
      <View style={styles.scriptTop}>
        <View style={styles.scriptTitleRow}>
          <Ionicons name="document-text-outline" size={18} color={colors.accent} />
          <Text style={styles.cardTitle}>{t('Production script')}</Text>
        </View>
        <Pill text={template ? t('Template') : t('AI script')} tone={template ? 'neutral' : 'good'} />
      </View>

      <Text style={styles.cardCaption}>
        {template
          ? t('Generated from the recipe steps by a template, not by an AI director.')
          : t('Written by the director model before rendering.')}
      </Text>

      <View style={styles.scriptStatus}>
        <Ionicons
          name={hasVideo ? 'videocam-outline' : 'film-outline'}
          size={14}
          color={hasVideo ? colors.good : colors.gold}
        />
        <Text style={styles.scriptStatusText}>
          {hasVideo
            ? t('Video file rendered.')
            : t('No video file was rendered. This is the storyboard only.')}
        </Text>
      </View>

      <View style={styles.scriptBlock}>
        <Text style={styles.scriptLabel}>{t('Video prompt')}</Text>
        <Text style={styles.scriptPrompt} numberOfLines={expanded ? undefined : 3}>
          {plan.videoPrompt}
        </Text>
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.scriptToggleRow, pressed && { opacity: 0.6 }]}>
          <Text style={styles.scriptToggle}>
            {expanded ? t('Show less') : t('Show full prompt')}
          </Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={13}
            color={colors.accent}
          />
        </Pressable>
      </View>

      <View style={styles.scriptBlock}>
        {scenes.map((scene) => (
          <View key={scene.index} style={styles.scriptScene}>
            <View style={styles.scriptSceneTop}>
              <Text style={styles.scriptSceneTitle} numberOfLines={2}>
                {t('Scene {index}', { index: scene.index })} · {scene.title}
              </Text>
              {scene.durationSec != null ? (
                <Text style={styles.frameDuration}>{scene.durationSec}s</Text>
              ) : null}
            </View>
            {scene.action ? <Text style={styles.cardCaption}>{scene.action}</Text> : null}
            {scene.overlayText ? (
              <Text style={styles.scriptOverlay}>
                {t('On-screen caption: {text}', { text: scene.overlayText })}
              </Text>
            ) : null}
          </View>
        ))}
      </View>

      {plan.styleNotes ? (
        <Text style={styles.scriptStyle}>{t('Style: {notes}', { notes: plan.styleNotes })}</Text>
      ) : null}
    </Card>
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
  heroStatus: {
    position: 'absolute',
    top: space.md,
    left: space.md,
    borderRadius: radius.pill,
    padding: 2,
    backgroundColor: 'rgba(11,10,9,0.62)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(248,243,236,0.16)',
  },
  playerTop: { position: 'absolute', top: space.md, right: space.md },
  playerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(11,10,9,0.55)',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(248,243,236,0.24)',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  playerBadgeText: { ...type.tiny, color: colors.white },
  playerBottom: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.md, gap: 3 },
  playerCaption: { ...type.heading, color: colors.white },
  playerDetail: { ...type.tiny, color: colors.inkDim, lineHeight: 16 },
  playerControls: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  playerTrack: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(248,243,236,0.22)',
    overflow: 'hidden',
  },
  playerFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
  playerTime: { ...type.tiny, color: colors.inkDim },
  videoOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
    backgroundColor: 'rgba(7,6,5,0.6)',
  },
  videoTitle: { ...type.bodyStrong, color: colors.white, textAlign: 'center' },
  videoHint: { ...type.small, color: colors.inkDim, textAlign: 'center' },
  videoRetry: {
    marginTop: space.xs,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: 7,
    backgroundColor: 'rgba(248,243,236,0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(248,243,236,0.3)',
  },
  videoRetryText: { ...type.smallStrong, color: colors.white },
  progressCard: { gap: space.md },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressValue: { ...type.subheading, color: colors.accent },
  cardTitle: { ...type.heading, color: colors.ink },
  cardCaption: { ...type.small, color: colors.muted },
  failureCard: { gap: space.sm, borderColor: 'rgba(255,111,97,0.4)' },
  failureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  failureTitle: { ...type.bodyStrong, color: colors.bad },
  noteCard: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  noteTitle: { ...type.smallStrong, color: colors.gold, marginBottom: 2 },
  scriptCard: { gap: space.md },
  scriptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  scriptTitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 },
  scriptStatus: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scriptStatusText: { ...type.tiny, color: colors.muted, flex: 1 },
  scriptBlock: { gap: space.sm },
  scriptLabel: { ...type.tiny, color: colors.inkDim, textTransform: 'uppercase', letterSpacing: 0.6 },
  scriptPrompt: { ...type.small, color: colors.inkDim, lineHeight: 19 },
  scriptToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  scriptToggle: { ...type.tiny, color: colors.accent, fontWeight: '700' },
  scriptScene: {
    gap: 3,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  scriptSceneTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  scriptSceneTitle: { ...type.bodyStrong, color: colors.ink, flex: 1 },
  scriptOverlay: { ...type.tiny, color: colors.gold },
  scriptStyle: { ...type.tiny, color: colors.muted, lineHeight: 17 },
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
