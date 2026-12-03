import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { previewApi } from '../../api/endpoints';
import type { PreviewView, ProductionPlan } from '../../api/types';
import { FilmPlayer } from '../../components/FilmPlayer';
import { InAppNotification } from '../../components/InAppNotification';
import {
  Artwork,
  Button,
  Card,
  ErrorText,
  ProgressBar,
  Screen,
  SectionHeader,
  Skeleton,
  Stat,
  type IconName,
} from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { t } from '../../lib/i18n';
import { colors, layout, radius, space, type } from '../../lib/theme';

const POLL_MS = 3000;
const TERMINAL = new Set(['succeeded', 'failed', 'cancelled']);

export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: winWidth } = useWindowDimensions();
  const contentWidth = Math.min(winWidth, layout.phoneWidth);
  const mediaWidth = Math.max(0, contentWidth - 24);
  // Keep the stage at the film's native 9:16 shape, so a 9:16 render fills it
  // edge to edge instead of being letterboxed inside a short landscape box.
  const mediaHeight = Math.round(mediaWidth * (16 / 9));
  const [preview, setPreview] = useState<PreviewView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeFrame, setActiveFrame] = useState(0);
  const [notice, setNotice] = useState<{ title: string; body: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastStatus = useRef<string | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const attachScroll = useCallback((node: ScrollViewInstance | null) => {
    scrollRef.current = node;
  }, []);
  const anchors = useRef<Record<string, number>>({});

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

  const dismissNotice = useCallback(() => setNotice(null), []);

  // Announce only the transition from queued/running to succeeded. Opening an
  // already-finished film from the library should not pop the banner again.
  useEffect(() => {
    if (!preview) return;
    const previous = lastStatus.current;
    lastStatus.current = preview.status;
    if (preview.status !== 'succeeded' || !previous || previous === 'succeeded') return;

    const hasVideo = Boolean(preview.result?.videoUrl);
    setNotice({
      title: hasVideo ? t('Your film is ready') : t('Your storyboard is ready'),
      body: hasVideo
        ? t('The video for “{name}” has finished generating.', { name: preview.recipe.name })
        : t('The storyboard is ready. Video generation is not enabled on this server.'),
    });
  }, [preview]);

  async function run(
    key: string,
    action: () => Promise<PreviewView | void>,
    after?: (value: PreviewView | void) => void,
  ) {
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
      <Screen
        scroll
        header={<PreviewTopBar title={t('Your film')} onBack={backToLibrary} />}>
        {error ? <ErrorText message={error} onRetry={load} /> : null}
        <Skeleton height={430} radiusValue={radius.media} />
        <Skeleton height={54} width="70%" />
        <Skeleton height={110} radiusValue={radius.card} />
        <Skeleton height={150} radiusValue={radius.card} />
      </Screen>
    );
  }

  const recipe = preview.recipe;
  const active = !TERMINAL.has(preview.status);
  const succeeded = preview.status === 'succeeded';
  const frames = preview.result?.storyboard ?? [];
  const videoUrl = preview.result?.videoUrl ?? null;
  const totalSeconds = frames.reduce((sum, frame) => sum + frame.durationSec, 0);
  const frameIndex = Math.min(activeFrame, Math.max(0, frames.length - 1));
  const subtitle = active
    ? t('Rendering your film')
    : `${t('AI film')} · ${t('{n} scenes', { n: frames.length })} · ${clock(totalSeconds)}`;

  const remember = (key: string) => (event: LayoutChangeEvent) => {
    anchors.current[key] = event.nativeEvent.layout.y;
  };

  const jump = (key: string) => {
    const y = anchors.current[key];
    if (typeof y !== 'number') return;
    const target = Math.max(0, y - 8);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ y: target, animated: true });
      return;
    }
    // Expo's web ScrollView does not always expose its instance ref. Fall back
    // to the host node so the dock still navigates in the browser preview.
    const webDocument = globalThis as unknown as {
      document?: {
        getElementById: (id: string) => { scrollTop: number } | null;
      };
    };
    const node = webDocument.document?.getElementById('preview-scroll');
    if (node) node.scrollTop = target;
  };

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

  const saveAndShare = async () => {
    if (busy) return;
    if (!preview.saved) {
      setBusy('save');
      setError(null);
      try {
        const next = await previewApi.setSaved(id, true);
        setPreview(next);
      } catch (e) {
        setError(messageFor(e));
        setBusy(null);
        return;
      }
      setBusy(null);
    }
    await share();
  };

  const remove = () =>
    Alert.alert(t('Delete this film?'), t('The preview and its recipe will be removed from your library.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: () => run('delete', () => previewApi.remove(id), () => router.replace('/library')),
      },
    ]);

  const mediaStatus = succeeded
    ? videoUrl
      ? t('Ready')
      : t('Sample film')
    : preview.status === 'failed'
      ? t('Failed')
      : preview.status === 'cancelled'
        ? t('Cancelled')
        : t('Rendering');
  const mediaTone = succeeded
    ? videoUrl
      ? colors.good
      : colors.gold
    : preview.status === 'failed'
      ? colors.bad
      : preview.status === 'cancelled'
        ? colors.muted
        : colors.accent;

  return (
    <View style={styles.screenRoot}>
      <Screen
        scroll
        scrollRef={attachScroll}
        scrollId="preview-scroll"
        contentContainerStyle={[styles.content, { maxWidth: layout.phoneWidth, width: '100%', alignSelf: 'center' }]}
        header={
          <PreviewTopBar
            title={recipe.name}
            subtitle={subtitle}
            onBack={backToLibrary}
            onExport={succeeded ? share : undefined}
          />
        }
      footer={
        <View style={[styles.footer, styles.footerNarrow]}>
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
              <Pressable
                onPress={share}
                accessibilityRole="button"
                accessibilityLabel={t('Share')}
                style={({ pressed }) => [styles.shareCircle, pressed && { opacity: 0.65 }]}>
                <Ionicons name="share-outline" size={19} color={colors.ink} />
              </Pressable>
              <Button
                title={t('Save & share')}
                size="lg"
                icon={preview.saved ? 'checkmark' : 'bookmark-outline'}
                loading={busy === 'save'}
                onPress={saveAndShare}
                style={styles.flex}
              />
            </View>
          ) : (
            <Button
              title={t('Back to library')}
              variant="secondary"
              size="lg"
              onPress={() => router.replace('/library')}
            />
          )}
        </View>
      }>
      <View style={[styles.media, { height: mediaHeight }]}>
        {videoUrl ? (
          <FilmPlayer
            url={videoUrl}
            rounded={0}
            showBadge={false}
            contentFit="contain"
            poster={<Artwork seed={recipe.name} rounded={0} style={StyleSheet.absoluteFill} />}
          />
        ) : succeeded ? (
          <FilmPlayer sample rounded={0} showBadge={false} contentFit="contain" />
        ) : (
          <>
            <Artwork seed={recipe.name} rounded={0} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['rgba(7,6,5,0.18)', 'rgba(7,6,5,0.55)', 'rgba(7,6,5,0.86)']}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.mediaCenter}>
              {active ? (
                <>
                  <Text style={styles.percent}>{preview.progress}%</Text>
                  <Text style={styles.mediaTitle}>{t('Rendering your film')}</Text>
                  <Text style={styles.mediaSub}>
                    {preview.status === 'queued'
                      ? t('Queued behind other renders. We will start as soon as a slot opens.')
                      : t('Writing scenes, shots and narration. This usually finishes in a minute or two.')}
                  </Text>
                </>
              ) : preview.status === 'failed' ? (
                <>
                  <Ionicons name="alert-circle-outline" size={30} color={colors.bad} />
                  <Text style={styles.mediaTitle}>{t('Render failed')}</Text>
                  <Text style={styles.mediaSub}>{preview.error ?? t('This preview did not finish.')}</Text>
                </>
              ) : (
                <>
                  <Ionicons name="film-outline" size={30} color={colors.muted} />
                  <Text style={styles.mediaTitle}>{t('Rendering cancelled')}</Text>
                  <Text style={styles.mediaSub}>
                    {t('Your monthly preview allowance was refunded. You can start again any time.')}
                  </Text>
                </>
              )}
            </View>
          </>
        )}

        <View pointerEvents="none" style={styles.mediaPills}>
          <View style={styles.mediaPill}>
            <View style={[styles.dot, { backgroundColor: mediaTone }]} />
            <Text style={styles.mediaPillText}>{mediaStatus}</Text>
          </View>
          {succeeded ? (
            <View style={styles.mediaPill}>
              <Ionicons name="tv-outline" size={11} color="rgba(255,255,255,0.82)" />
              <Text style={styles.mediaPillText}>HD</Text>
            </View>
          ) : null}
        </View>
      </View>

      {active ? (
        <View style={styles.flatCard}>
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
        </View>
      ) : null}

      {preview.status === 'failed' ? (
        <View style={[styles.flatCard, styles.failureCard]}>
          <View style={styles.failureRow}>
            <Ionicons name="alert-circle" size={20} color={colors.bad} />
            <Text style={styles.failureTitle}>{t('Preview could not be made')}</Text>
          </View>
          <Text style={styles.cardCaption}>
            {preview.error ?? t('Something went wrong while rendering. Your monthly allowance was refunded.')}
          </Text>
        </View>
      ) : null}

      {preview.status === 'cancelled' ? (
        <View style={styles.flatCard}>
          <Text style={styles.cardTitle}>{t('Rendering cancelled')}</Text>
          <Text style={styles.cardCaption}>
            {t('Your monthly preview allowance was refunded. You can start again any time.')}
          </Text>
        </View>
      ) : null}

      {frames.length > 0 ? (
        <>
          <View style={styles.sceneHead}>
            <View style={styles.sceneTitleRow}>
              <Text style={styles.sceneTitle}>{t('Storyboard')}</Text>
              <Text style={styles.sceneCount}>{t('{n} scenes', { n: frames.length })}</Text>
            </View>
            <Text style={styles.sceneHint}>{t('Tap a scene')}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.clipScroll}
            contentContainerStyle={styles.clips}>
            {frames.map((frame, index) => {
              const selected = index === frameIndex;
              const width = Math.max(64, Math.min(108, frame.durationSec * 7.5));
              return (
                <Pressable
                  key={frame.index}
                  onPress={() => setActiveFrame(index)}
                  accessibilityRole="button"
                  accessibilityLabel={t('Scene {index}', { index: index + 1 })}
                  style={[styles.clip, { width }, selected && styles.clipSelected]}>
                  <Artwork
                    seed={`${recipe.name}-${frame.index}`}
                    rounded={0}
                    emojiSize={18}
                    style={StyleSheet.absoluteFill}
                  />
                  <LinearGradient
                    colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.62)']}
                    pointerEvents="none"
                    style={StyleSheet.absoluteFill}
                  />
                  <Text style={styles.clipIndex}>{index + 1}</Text>
                  <Text style={styles.clipTime}>{clock(frame.durationSec)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={styles.activeCaption} numberOfLines={2}>
            {frames[frameIndex]?.caption}
          </Text>
        </>
      ) : null}

      {succeeded ? (
        <View style={styles.options} onLayout={remember('voice')}>
          <Option icon="mic-outline" label={t('Voiceover')} value={t(recipe.voice)} />
          <Option icon="film-outline" label={t('Scenes')} value={String(frames.length)} />
          <Option icon="time-outline" label={t('Duration')} value={clock(totalSeconds)} />
        </View>
      ) : null}

      {succeeded ? (
        <View style={styles.dock}>
          <DockItem icon="document-text-outline" label={t('Recipe')} onPress={() => jump('recipe')} />
          <DockItem icon="leaf-outline" label={t('Nutrition')} onPress={() => jump('nutrition')} />
          <DockItem icon="film-outline" label={t('Storyboard')} onPress={() => jump('storyboard')} />
          <DockItem icon="mic-outline" label={t('Voiceover')} onPress={() => jump('voice')} />
          <DockItem
            icon={preview.saved ? 'bookmark' : 'bookmark-outline'}
            label={preview.saved ? t('Saved') : t('Save')}
            onPress={save}
          />
          <DockItem icon="share-outline" label={t('Share')} onPress={share} />
        </View>
      ) : null}

      {preview.result?.note ? (
        <View style={styles.noteCard}>
          <Ionicons name="information-circle-outline" size={18} color={colors.gold} />
          <View style={styles.flex}>
            <Text style={styles.noteTitle}>{t('Storyboard mode')}</Text>
            <Text style={styles.cardCaption}>{t(preview.result.note)}</Text>
          </View>
        </View>
      ) : null}

      {preview.plan && !active ? (
        <ScriptCard
          plan={preview.plan}
          template={/demo/i.test(preview.result?.note ?? '')}
          hasVideo={Boolean(videoUrl)}
          sample={succeeded && !videoUrl}
        />
      ) : null}

      <View style={styles.recipeHero} onLayout={remember('recipe')}>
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

      <View onLayout={remember('nutrition')}>
        {recipe.nutrition ? (
          <View style={styles.flatCard}>
            <View style={styles.statRow}>
              <Stat value={Math.round(recipe.nutrition.kcal)} unit="kcal" label={t('Energy')} />
              <View style={styles.statDivider} />
              <Stat value={Math.round(recipe.nutrition.proteinG)} unit="g" label={t('Protein')} />
              <View style={styles.statDivider} />
              <Stat value={Math.round(recipe.nutrition.fatG)} unit="g" label={t('Fat')} />
              <View style={styles.statDivider} />
              <Stat value={Math.round(recipe.nutrition.carbsG)} unit="g" label={t('Carbs')} />
            </View>
            <Text style={[styles.cardCaption, styles.nutritionNote]}>
              {t('Estimated per serving, not a lab measurement.')}
            </Text>
          </View>
        ) : null}
      </View>

      <View onLayout={remember('storyboard')}>
        {frames.length > 0 ? (
          <>
            <View style={styles.sectionPad}>
              <SectionHeader
                title={t('Storyboard')}
                caption={t('{scenes} scenes · about {minutes} min', {
                  scenes: frames.length,
                  minutes: Math.max(1, Math.round(totalSeconds / 60)),
                })}
              />
            </View>
            <Card style={styles.timeline}>
              {frames.map((frame, index) => (
                <View key={frame.index} style={[styles.frame, index === 0 && { paddingTop: 0, borderTopWidth: 0 }]}>
                  <View style={styles.frameArtWrap}>
                    <Artwork seed={`${recipe.name}-${frame.index}`} size={52} rounded={14} emojiSize={18} />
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
      </View>

      <View style={styles.sectionPad}>
        <SectionHeader title={t('Ingredients')} caption={t(recipe.unit)} />
      </View>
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
          <View style={styles.sectionPad}>
            <SectionHeader title={t('Method')} caption={t('{n} steps', { n: recipe.steps.length })} />
          </View>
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

      <View style={styles.sectionPad}>
        <ErrorText message={error} />
      </View>

      <Pressable
        onPress={remove}
        disabled={busy !== null}
        accessibilityRole="button"
        style={({ pressed }) => [styles.deleteRow, pressed && { opacity: 0.6 }]}>
        <Ionicons name="trash-outline" size={17} color={colors.bad} />
        <Text style={styles.deleteText}>{busy === 'delete' ? t('Deleting…') : t('Delete this film')}</Text>
      </Pressable>
    </Screen>
      <InAppNotification
        visible={notice !== null}
        title={notice?.title ?? ''}
        body={notice?.body ?? ''}
        onPress={() => {
          dismissNotice();
          setActiveFrame(0);
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        }}
        onClose={dismissNotice}
      />
    </View>
  );
}

function PreviewTopBar({
  title,
  subtitle,
  onBack,
  onExport,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onExport?: () => void;
}) {
  return (
    <View style={styles.topBar}>
      <Pressable
        onPress={onBack}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t('Go back')}
        style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.6 }]}>
        <Ionicons name="chevron-back" size={22} color={colors.ink} />
      </Pressable>
      <View style={styles.topCenter}>
        <Text style={styles.topTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.topSub} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onExport ? (
        <Pressable
          onPress={onExport}
          accessibilityRole="button"
          accessibilityLabel={t('Export')}
          style={({ pressed }) => [styles.exportPill, pressed && { opacity: 0.8 }]}>
          <LinearGradient
            colors={['#FFCDA4', '#FF8A55', '#EE5F28']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="share-outline" size={13} color="#2A1206" />
          <Text style={styles.exportText}>{t('Export')}</Text>
        </Pressable>
      ) : (
        <View style={styles.exportSpacer} />
      )}
    </View>
  );
}

function Option({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={styles.option}>
      <Ionicons name={icon} size={13} color={colors.faint} />
      <Text style={styles.optionLabel}>{label}</Text>
      <Text style={styles.optionValue}>{value}</Text>
    </View>
  );
}

function DockItem({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.dockItem, pressed && { opacity: 0.55 }]}>
      <Ionicons name={icon} size={21} color={colors.muted} />
      <Text style={styles.dockLabel}>{label}</Text>
    </Pressable>
  );
}

function ScriptCard({
  plan,
  template,
  hasVideo,
  sample,
}: {
  plan: ProductionPlan;
  template: boolean;
  hasVideo: boolean;
  sample: boolean;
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
        <View style={styles.scriptBadge}>
          <Text style={styles.scriptBadgeText}>{template ? t('Template') : t('AI script')}</Text>
        </View>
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
            : sample
              ? t('Sample film shown. Your own render replaces it when a video provider is connected.')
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
          <Text style={styles.scriptToggle}>{expanded ? t('Show less') : t('Show full prompt')}</Text>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={13} color={colors.accent} />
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

      {plan.styleNotes ? <Text style={styles.scriptStyle}>{t('Style: {notes}', { notes: plan.styleNotes })}</Text> : null}
    </Card>
  );
}

function backToLibrary() {
  if (router.canGoBack()) router.back();
  else router.replace('/library');
}

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  screenRoot: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 0, paddingBottom: 120, gap: 0 },
  sectionPad: { paddingHorizontal: space.lg },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    width: '100%',
    maxWidth: layout.phoneWidth,
    alignSelf: 'center',
    minHeight: 54,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
    backgroundColor: colors.panel,
  },
  backButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  topCenter: { flex: 1, alignItems: 'center' },
  topTitle: { fontSize: 13.5, fontWeight: '700', color: colors.ink, letterSpacing: 0.1 },
  topSub: { ...type.tiny, color: colors.faint, fontWeight: '500', marginTop: 1 },
  exportPill: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  exportText: { fontSize: 11, fontWeight: '800', color: '#2A1206' },
  exportSpacer: { width: 64 },

  media: {
    marginHorizontal: 12,
    marginTop: 6,
    borderRadius: radius.media,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLineSoft,
  },
  mediaCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: space.xl,
  },
  percent: { fontSize: 28, fontWeight: '800', letterSpacing: -0.8, color: colors.white },
  mediaTitle: { ...type.bodyStrong, color: colors.white, textAlign: 'center' },
  mediaSub: { ...type.small, color: colors.inkDim, textAlign: 'center', maxWidth: 290 },
  mediaPills: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mediaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: 'rgba(8,7,6,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  mediaPillText: { fontSize: 9, fontWeight: '600', color: 'rgba(255,255,255,0.9)', letterSpacing: 0.2 },
  dot: { width: 4, height: 4, borderRadius: 2 },

  sceneHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: 14,
    paddingBottom: 8,
  },
  sceneTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  sceneTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  sceneCount: { fontSize: 10, color: colors.faint },
  sceneHint: { fontSize: 9.5, color: colors.accent },
  clipScroll: { flexGrow: 0 },
  clips: { paddingHorizontal: space.lg, gap: 6 },
  clip: { height: 46, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.card, opacity: 0.8 },
  clipSelected: { opacity: 1, borderWidth: 2, borderColor: colors.accent, borderRadius: 7 },
  clipIndex: {
    position: 'absolute',
    top: 3,
    left: 4,
    fontSize: 8,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  clipTime: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    fontSize: 7.5,
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
    color: colors.white,
  },
  activeCaption: {
    ...type.small,
    color: colors.inkDim,
    paddingHorizontal: space.lg,
    paddingTop: 8,
    lineHeight: 18,
  },

  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: space.lg,
    paddingTop: 14,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 9,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.045)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  optionLabel: { fontSize: 9, color: colors.faint },
  optionValue: { fontSize: 9.5, fontWeight: '600', color: '#E4DACE' },

  dock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: 16,
    paddingBottom: 4,
  },
  dockItem: { flex: 1, alignItems: 'center', gap: 6 },
  dockLabel: { fontSize: 9, color: colors.faint, letterSpacing: 0.2 },

  flatCard: {
    marginHorizontal: space.lg,
    marginTop: space.lg,
    padding: space.lg,
    gap: space.md,
    borderRadius: radius.card,
    backgroundColor: colors.panelHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  failureCard: { borderColor: 'rgba(255,122,107,0.35)' },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressValue: { ...type.subheading, color: colors.accent },
  cardTitle: { ...type.bodyStrong, color: colors.ink },
  cardCaption: { ...type.small, color: colors.muted },
  failureRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  failureTitle: { ...type.bodyStrong, color: colors.bad },

  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    marginHorizontal: space.lg,
    marginTop: space.lg,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: 'rgba(245,199,126,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(245,199,126,0.2)',
  },
  noteTitle: { ...type.smallStrong, color: colors.gold, marginBottom: 2 },

  scriptCard: { marginHorizontal: space.lg, marginTop: space.lg, gap: space.md },
  scriptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  scriptTitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flex: 1 },
  scriptBadge: {
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  scriptBadgeText: { fontSize: 8.5, fontWeight: '700', color: colors.muted },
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

  recipeHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
  },
  recipeTitle: { ...type.title, color: colors.ink },
  nutritionNote: { marginTop: 2 },
  statRow: { flexDirection: 'row', alignItems: 'center' },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
    backgroundColor: colors.line,
    marginHorizontal: space.sm,
  },

  timeline: { marginHorizontal: space.lg, gap: 0 },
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

  card: { marginHorizontal: space.lg, gap: space.md },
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

  footer: { gap: space.xs },
  footerNarrow: { width: '100%', maxWidth: layout.phoneWidth, alignSelf: 'center' },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shareCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panelHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairlineStrong,
  },

  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingVertical: space.lg,
  },
  deleteText: { ...type.smallStrong, color: colors.bad },
});
