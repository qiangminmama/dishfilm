import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { recognitionApi } from '../../api/endpoints';
import type { RecognitionView } from '../../api/types';
import {
  Artwork,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorText,
  Field,
  Pill,
  Screen,
  SectionHeader,
  Segmented,
  Skeleton,
  Stat,
  Stepper,
  TopBar,
} from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { t } from '../../lib/i18n';
import { clearPendingRecognition } from '../../lib/pendingRecognition';
import { colors, radius, space, type } from '../../lib/theme';
import { useOptions } from '../../lib/useOptions';
import { ProcessingOverlay } from '../../components/ProcessingOverlay';

export default function Recognition() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { options, error: optionsError, retry: retryOptions } = useOptions();
  const [rec, setRec] = useState<RecognitionView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [servings, setServings] = useState(2);
  const [unit, setUnit] = useState('US');
  const [kitchen, setKitchen] = useState('');
  const [host, setHost] = useState('');
  const [voice, setVoice] = useState('');
  const [ingredients, setIngredients] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const load = async () => {
      try {
        const r = await recognitionApi.get(id);
        if (cancelled) return;
        setRec(r);
        if (r.status === 'succeeded' || r.status === 'failed') {
          await clearPendingRecognition();
        }
        if (r.dish) {
          setName(r.dish.dishName);
          setIngredients(r.dish.ingredients.map((i) => i.name));
          setServings(r.dish.baseServings);
        }
        if ((r.status === 'queued' || r.status === 'processing') && attempts < 120) {
          attempts += 1;
          timer = setTimeout(load, 2000);
        }
      } catch (e) {
        if (!cancelled) setLoadError(messageFor(e));
      }
    };

    void load();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [id]);

  if (loadError) {
    return (
      <Screen header={<TopBar title={t('Review')} back />}>
        <EmptyState
          icon="cloud-offline-outline"
          title={t('Could not load this dish')}
          body={loadError}
          action={t('Go back')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  if (!rec) {
    return (
      <Screen header={<TopBar title={t('Review')} subtitle={t('Step 2 of 3 · Recipe')} back />} scroll>
        <Skeleton height={110} radiusValue={radius.lg} />
        <Skeleton height={92} radiusValue={radius.lg} />
        <Skeleton height={150} radiusValue={radius.lg} />
        <Skeleton height={180} radiusValue={radius.lg} />
      </Screen>
    );
  }

  if (rec.status === 'queued' || rec.status === 'processing') {
    return (
      <Screen header={<TopBar title={t('Review')} subtitle={t('Step 2 of 3 · Recipe')} back />}>
        <View style={styles.processing}>
          <View style={styles.processingOrb}>
            <ActivityIndicator color={colors.accent} size="large" />
          </View>
          <Text style={styles.processingTitle}>{t('Recognition in progress')}</Text>
          <Text style={styles.processingBody}>
            {t('You can leave this screen. The result will be saved when it is ready.')}
          </Text>
          <Button title={t('Back to studio')} onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );
  }

  if (rec.status !== 'succeeded' || !rec.dish) {
    return (
      <Screen header={<TopBar title={t('Review')} back />}>
        <EmptyState
          icon="alert-circle-outline"
          title={t('Dish not recognised')}
          body={rec.error ?? t('We could not identify this dish. Try another photo with the whole plate in frame.')}
          action={t('Try another photo')}
          onAction={() => router.replace('/analyse')}
        />
      </Screen>
    );
  }

  const dish = rec.dish;
  const { perServing } = dish;
  const confidence = Math.round(dish.confidence * 100);
  const activeKitchen = kitchen || options?.kitchens[0] || '';
  const activeHost = host || options?.hosts[0] || '';
  const activeVoice = voice || options?.voices[0] || '';
  const activeUnit = options?.units.includes(unit) ? unit : (options?.units[0] ?? unit);

  async function startPreview() {
    if (!options || !name.trim() || ingredients.filter((i) => i.trim()).length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const preview = await recognitionApi.preview(id, {
        name: name.trim(),
        ingredientNames: ingredients.map((i) => i.trim()).filter(Boolean),
        servings,
        unit: activeUnit,
        kitchen: activeKitchen,
        host: activeHost,
        voice: activeVoice,
      });
      router.replace(`/preview/${preview.id}`);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      scroll
      header={<TopBar title={t('Review')} subtitle={t('Step 2 of 3 · Recipe')} back />}
      footer={
        <View style={styles.footer}>
          <Button
            title={t('Create video preview')}
            size="lg"
            icon="videocam"
            onPress={startPreview}
            loading={busy}
            disabled={!options || !name.trim() || ingredients.filter((i) => i.trim()).length === 0}
          />
          <Text style={styles.footerHint}>{t('One video preview is used when rendering starts.')}</Text>
        </View>
      }>
      <Card style={styles.summary}>
        <View style={styles.summaryTop}>
          <Artwork seed={dish.dishName} size={64} rounded={18} />
          <View style={styles.flex}>
            <Text style={styles.summaryKicker}>{t('We think this is')}</Text>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {dish.dishName}
            </Text>
            <View style={styles.confidenceRow}>
              <Pill
                text={t('{n}% match', { n: confidence })}
                tone={dish.confidence >= 0.7 ? 'good' : 'warn'}
                icon="sparkles"
              />
              <Text style={styles.summaryMeta}>{t('Base {n} servings', { n: dish.baseServings })}</Text>
            </View>
          </View>
        </View>
        <Text style={styles.summaryBody}>
          {t(
            'Check the name, servings and ingredients below. Everything you fix here is fed into the recipe and the film.',
          )}
        </Text>
      </Card>

      <Card style={styles.nutrition}>
        <View style={styles.nutritionHeader}>
          <Text style={styles.cardTitle}>{t('Per serving')}</Text>
          <Text style={styles.cardCaption}>{t('estimate')}</Text>
        </View>
        <View style={styles.statRow}>
          <Stat value={Math.round(perServing.kcal)} unit="kcal" label={t('Energy')} />
          <View style={styles.statDivider} />
          <Stat value={Math.round(perServing.proteinG)} unit="g" label={t('Protein')} />
          <View style={styles.statDivider} />
          <Stat value={Math.round(perServing.fatG)} unit="g" label={t('Fat')} />
          <View style={styles.statDivider} />
          <Stat value={Math.round(perServing.carbsG)} unit="g" label={t('Carbs')} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle}>{t('Recipe details')}</Text>
        <Field
          label={t('Dish name')}
          value={name}
          onChangeText={setName}
          maxLength={70}
          placeholder={t('Name this dish')}
        />

        <View style={styles.fieldRow}>
          <View style={styles.flex}>
            <Text style={styles.label}>{t('Servings')}</Text>
            <Stepper value={servings} min={options?.servings.min ?? 1} max={options?.servings.max ?? 12} onChange={setServings} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.label}>{t('Units')}</Text>
            <Segmented
              options={options?.units ?? ['US', 'Metric']}
              value={activeUnit}
              onChange={setUnit}
              renderLabel={t}
            />
          </View>
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>{t('Ingredients')}</Text>
            <Text style={styles.cardCaption}>{t('Amounts scale to {n} servings', { n: servings })}</Text>
          </View>
          <Pill text={`${ingredients.filter((i) => i.trim()).length}`} tone="accent" />
        </View>

        {ingredients.map((ing, index) => (
          <View key={index} style={styles.ingredientRow}>
            <View style={styles.ingredientIndex}>
              <Text style={styles.ingredientIndexText}>{index + 1}</Text>
            </View>
            <Field
              value={ing}
              onChangeText={(text) => setIngredients((arr) => arr.map((item, i) => (i === index ? text : item)))}
              placeholder={t('Ingredient')}
              maxLength={50}
              style={styles.flex}
            />
            <Pressable
              onPress={() => setIngredients((arr) => arr.filter((_, i) => i !== index))}
              accessibilityRole="button"
              accessibilityLabel={t('Remove ingredient {n}', { n: index + 1 })}
              hitSlop={8}
              style={({ pressed }) => [styles.removeButton, pressed && { opacity: 0.6 }]}>
              <Ionicons name="close" size={16} color={colors.faint} />
            </Pressable>
          </View>
        ))}

        <Pressable
          onPress={() => setIngredients((arr) => [...arr, ''])}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.7 }]}>
          <Ionicons name="add" size={16} color={colors.accent} />
          <Text style={styles.addText}>{t('Add an ingredient')}</Text>
        </Pressable>
      </Card>

      {dish.steps.length > 0 ? (
        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{t('Method')}</Text>
            <Text style={styles.cardCaption}>{t('{n} steps', { n: dish.steps.length })}</Text>
          </View>
          {dish.steps.map((step, index) => (
            <View key={index} style={styles.stepRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{index + 1}</Text>
              </View>
              <View style={styles.flex}>
                {step.title ? <Text style={styles.stepTitle}>{step.title}</Text> : null}
                <Text style={styles.stepText}>{step.text}</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <SectionHeader title={t('Video style')} caption={t('This shapes the storyboard and narration')} />

      <Card style={styles.card}>
        <Text style={styles.label}>{t('Kitchen mood')}</Text>
        <View style={styles.chipWrap}>
          {(options?.kitchens ?? []).map((option) => (
            <Chip key={option} label={t(option)} active={option === activeKitchen} onPress={() => setKitchen(option)} />
          ))}
        </View>

        <Text style={styles.label}>{t('Host')}</Text>
        <View style={styles.chipWrap}>
          {(options?.hosts ?? []).map((option) => (
            <Chip key={option} label={t(option)} active={option === activeHost} onPress={() => setHost(option)} />
          ))}
        </View>

        <Text style={styles.label}>{t('Narration voice')}</Text>
        <View style={styles.chipWrap}>
          {(options?.voices ?? []).map((option) => (
            <Chip key={option} label={t(option)} active={option === activeVoice} onPress={() => setVoice(option)} />
          ))}
        </View>

        {!options ? <Text style={styles.cardCaption}>{t('Loading style options…')}</Text> : null}
      </Card>

      <ErrorText message={error ?? optionsError} onRetry={optionsError ? retryOptions : undefined} />

      <ProcessingOverlay
        visible={busy}
        title={t('Starting your film')}
        steps={[t('Saving the recipe'), t('Directing the scenes'), t('Queuing the render')]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  processing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
  processingOrb: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
  },
  processingTitle: { ...type.heading, color: colors.ink, textAlign: 'center' },
  processingBody: { ...type.small, color: colors.muted, textAlign: 'center', maxWidth: 280 },
  footer: { gap: space.xs },
  footerHint: { ...type.tiny, color: colors.faint, textAlign: 'center', fontWeight: '500' },
  summary: { gap: space.md },
  summaryTop: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  summaryKicker: { ...type.kicker, color: colors.faint },
  summaryTitle: { ...type.heading, color: colors.ink, marginTop: 2 },
  confidenceRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 6, flexWrap: 'wrap' },
  summaryMeta: { ...type.tiny, color: colors.faint, fontWeight: '500' },
  summaryBody: { ...type.small, color: colors.muted },
  nutrition: { gap: space.lg },
  nutritionHeader: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  cardTitle: { ...type.heading, color: colors.ink },
  cardCaption: { ...type.small, color: colors.faint },
  statRow: { flexDirection: 'row', alignItems: 'center' },
  statDivider: { width: StyleSheet.hairlineWidth, height: 32, backgroundColor: colors.line, marginHorizontal: space.sm },
  card: { gap: space.md },
  fieldRow: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-start' },
  label: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ingredientRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ingredientIndex: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  ingredientIndexText: { ...type.tiny, color: colors.accent },
  removeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
  addText: { ...type.smallStrong, color: colors.accent },
  stepRow: { flexDirection: 'row', gap: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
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
  stepTitle: { ...type.bodyStrong, color: colors.ink },
  stepText: { ...type.small, color: colors.muted, marginTop: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
