import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { fridgeApi } from '../../api/endpoints';
import type { FridgeScannedItem, FridgeScanView } from '../../api/types';
import { ProcessingOverlay } from '../../components/ProcessingOverlay';
import { Button, Card, ErrorText, Field, Pill, Screen, TopBar } from '../../components/ui';
import { categoryEmoji } from '../../lib/art';
import { messageFor } from '../../lib/errors';
import { t } from '../../lib/i18n';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../../lib/pickImage';
import { colors, radius, space, type } from '../../lib/theme';

type Draft = Omit<FridgeScannedItem, 'quantity'> & { quantity: string; keep: boolean };

export default function Scan() {
  const params = useLocalSearchParams<{ photoUri?: string; photoMime?: string; auto?: string }>();
  const [photo, setPhoto] = useState<PickedImage | null>(() =>
    params.photoUri
      ? { uri: params.photoUri, mime: params.photoMime || 'image/jpeg' }
      : null,
  );
  const autoStarted = useRef(false);
  const [scan, setScan] = useState<FridgeScanView | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<'library' | 'camera' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(source: 'library' | 'camera') {
    if (picking || busy) return;
    setPicking(source);
    setError(null);
    try {
      const picked = source === 'library' ? await pickFromLibrary() : await pickFromCamera();
      if (picked) {
        setPhoto(picked);
        setScan(null);
        setDrafts([]);
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setPicking(null);
    }
  }

  const readFridge = useCallback(async () => {
    if (!photo || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await fridgeApi.scan(photo.uri, photo.mime);
      setScan(result);
      if (result.status === 'succeeded') {
        setDrafts(
          result.items.map((item) => ({ ...item, quantity: item.quantity ?? '', keep: true })),
        );
      } else {
        setError(result.error ?? t('We could not read this photo. Try again with better light.'));
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }, [busy, photo]);

  useEffect(() => {
    if (params.auto !== '1' || !photo || autoStarted.current) return;
    autoStarted.current = true;
    void readFridge();
  }, [params.auto, photo, readFridge]);

  async function save() {
    if (!scan) return;
    const items = drafts
      .filter((draft) => draft.keep && draft.name.trim())
      .map((draft) => ({
        name: draft.name.trim(),
        category: draft.category,
        quantity: draft.quantity.trim() || '1',
      }));
    if (items.length === 0) {
      setError(t('Keep at least one item to save.'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await fridgeApi.confirm(scan.id, items);
      router.back();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  function update(index: number, patch: Partial<Draft>) {
    setDrafts((arr) => arr.map((draft, i) => (i === index ? { ...draft, ...patch } : draft)));
  }

  const kept = drafts.filter((draft) => draft.keep && draft.name.trim()).length;

  return (
    <Screen
      scroll
      header={<TopBar title={t('Scan fridge')} subtitle={t('Check before saving')} back />}
      footer={
        drafts.length > 0 ? (
          <Button
            title={
              kept === 0
                ? t('Keep at least one item')
                : kept === 1
                  ? t('Save {n} item', { n: kept })
                  : t('Save {n} items', { n: kept })
            }
            size="lg"
            icon="checkmark-circle"
            onPress={save}
            loading={busy}
            disabled={kept === 0}
          />
        ) : undefined
      }>
      <Pressable
        onPress={() => choose('library')}
        disabled={busy || picking !== null}
        accessibilityRole="button"
        accessibilityLabel={t('Choose a fridge photo')}
        style={({ pressed }) => [styles.stage, pressed && { opacity: 0.9 }]}>
        {photo ? (
          <>
            <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
            <LinearGradient colors={['transparent', 'rgba(7,6,5,0.66)']} style={styles.stageScrim}>
              <View style={styles.stageBadge}>
                <Ionicons name="camera" size={13} color={colors.ink} />
                <Text style={styles.stageBadgeText}>{t('Tap to replace photo')}</Text>
              </View>
            </LinearGradient>
          </>
        ) : (
          <View style={styles.stageEmpty}>
            <View style={styles.stageIcon}>
              <Ionicons name="snow-outline" size={28} color={colors.sage} />
            </View>
            <Text style={styles.stageTitle}>{t('Show us the shelf')}</Text>
            <Text style={styles.stageBody}>
              {t('One clear photo of your fridge is enough. We suggest the food and you confirm it.')}
            </Text>
          </View>
        )}
      </Pressable>

      <View style={styles.sourceRow}>
        <SourceButton
          icon="camera-outline"
          label={picking === 'camera' ? t('Opening…') : t('Camera')}
          onPress={() => choose('camera')}
          disabled={busy || picking !== null}
        />
        <SourceButton
          icon="albums-outline"
          label={picking === 'library' ? t('Opening…') : t('Library')}
          onPress={() => choose('library')}
          disabled={busy || picking !== null}
        />
      </View>

      {drafts.length === 0 ? (
        <Button
          title={t('Read my fridge')}
          size="lg"
          icon="scan"
          onPress={readFridge}
          disabled={!photo || busy || picking !== null}
        />
      ) : null}

      <ErrorText message={error} />

      {drafts.length === 0 ? (
        <Card style={styles.tips}>
          <View style={styles.tipRow}>
            <Ionicons name="sunny-outline" size={17} color={colors.gold} />
            <Text style={styles.tipText}>{t('Open the door or use the light inside — avoid flash glare.')}</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="list-outline" size={17} color={colors.gold} />
            <Text style={styles.tipText}>{t('One shelf per photo reads more accurately than the whole fridge.')}</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.gold} />
            <Text style={styles.tipText}>{t('Nothing is saved until you confirm the list below.')}</Text>
          </View>
          <View style={styles.tipRow}>
            <Ionicons name="calendar-outline" size={17} color={colors.gold} />
            <Text style={styles.tipText}>
              {t('Shelf life is estimated by food type, not read from the printed date.')}
            </Text>
          </View>
        </Card>
      ) : (
        <Card style={styles.reviewCard}>
          <View style={styles.reviewHeader}>
            <View style={styles.flex}>
              <Text style={styles.reviewTitle}>{t('Found {n} items', { n: drafts.length })}</Text>
              <Text style={styles.reviewCaption}>
                {t('Untick anything that is wrong, or fix the name and amount.')}
              </Text>
            </View>
            <Pill text={t('{n} kept', { n: kept })} tone="accent" />
          </View>

          {drafts.map((draft, index) => (
            <View key={index} style={[styles.draft, !draft.keep && styles.dropped]}>
              <Pressable
                onPress={() => update(index, { keep: !draft.keep })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: draft.keep }}
                accessibilityLabel={t('Keep {name}', { name: draft.name || t('Item name') })}
                hitSlop={8}
                style={({ pressed }) => [styles.checkbox, draft.keep && styles.checkboxOn, pressed && { opacity: 0.7 }]}>
                {draft.keep ? <Ionicons name="checkmark" size={14} color="#1A0E09" /> : null}
              </Pressable>
              <Text style={styles.draftEmoji}>{categoryEmoji(draft.category)}</Text>
              <View style={styles.flex}>
                <Field
                  value={draft.name}
                  onChangeText={(text) => update(index, { name: text })}
                  placeholder={t('Item name')}
                  maxLength={50}
                />
                <Text style={styles.draftCategory}>{t(draft.category)}</Text>
              </View>
              <Field
                value={draft.quantity}
                onChangeText={(text) => update(index, { quantity: text })}
                placeholder={t('qty')}
                maxLength={40}
                style={styles.qty}
              />
            </View>
          ))}
        </Card>
      )}

      <ProcessingOverlay
        visible={busy && !scan}
        title={t('Checking the shelves')}
        steps={[t('Uploading the photo'), t('Reading labels'), t('Counting quantities'), t('Estimating dates')]}
      />
    </Screen>
  );
}

function SourceButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'camera-outline' | 'albums-outline';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.source, pressed && { opacity: 0.75 }, disabled && { opacity: 0.5 }]}>
      <Ionicons name={icon} size={17} color={colors.ink} />
      <Text style={styles.sourceText}>{label}</Text>
    </Pressable>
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
  stageScrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', padding: space.lg },
  stageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(11,10,9,0.7)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stageBadgeText: { ...type.tiny, color: colors.ink },
  stageEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs, padding: space.xl },
  stageIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(169,183,139,0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(169,183,139,0.3)',
    marginBottom: space.sm,
  },
  stageTitle: { ...type.heading, color: colors.ink },
  stageBody: { ...type.small, color: colors.muted, textAlign: 'center', maxWidth: 260 },
  sourceRow: { flexDirection: 'row', gap: space.md },
  source: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
  },
  sourceText: { ...type.smallStrong, color: colors.ink },
  tips: { gap: space.md },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  tipText: { ...type.small, color: colors.muted, flex: 1 },
  reviewCard: { gap: space.lg },
  reviewHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  reviewTitle: { ...type.heading, color: colors.ink },
  reviewCaption: { ...type.small, color: colors.muted, marginTop: 2 },
  draft: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dropped: { opacity: 0.4 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: space.md,
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  draftEmoji: { fontSize: 18, marginTop: space.md + 2 },
  draftCategory: { ...type.tiny, color: colors.faint, marginTop: 3, fontWeight: '500' },
  qty: { width: 78, marginTop: 0 },
});
