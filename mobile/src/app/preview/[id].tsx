import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams, Stack } from 'expo-router';
import { previewApi } from '../../api/endpoints';
import type { PreviewView } from '../../api/types';
import { Button, Card, ErrorText, Pill } from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { colors, space } from '../../lib/theme';

const POLL_MS = 3000;
const TERMINAL = new Set(['succeeded', 'failed', 'cancelled']);

export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [preview, setPreview] = useState<PreviewView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const p = await previewApi.get(id);
      setPreview(p);
      setError(null);
      if (!TERMINAL.has(p.status)) {
        timer.current = setTimeout(load, POLL_MS);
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

  async function run(action: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      after?.();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  if (!preview) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{error ?? 'Loading…'}</Text>
      </View>
    );
  }

  const active = !TERMINAL.has(preview.status);
  const frames = preview.result?.storyboard ?? [];

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: preview.recipe.name }} />

      <Card>
        <View style={styles.row}>
          <Text style={styles.heading}>{preview.recipe.name}</Text>
          <Pill text={statusText(preview.status)} tone={toneFor(preview.status)} />
        </View>
        {active ? (
          <>
            <Text style={styles.body}>Building your video… {preview.progress}%</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(4, preview.progress)}%` }]} />
            </View>
          </>
        ) : null}
        {preview.status === 'failed' ? (
          <Text style={styles.error}>{preview.error ?? 'The preview could not be made. Your allowance was refunded.'}</Text>
        ) : null}
        {preview.status === 'cancelled' ? <Text style={styles.body}>Cancelled. Your allowance was refunded.</Text> : null}
      </Card>

      {preview.status === 'succeeded' && preview.result?.note ? (
        <Card>
          <Text style={styles.note}>{preview.result.note}</Text>
        </Card>
      ) : null}

      {preview.status === 'succeeded' && preview.result?.videoUrl ? (
        <Card>
          <Text style={styles.body}>Video is ready.</Text>
          <Text style={styles.note}>{preview.result.videoUrl}</Text>
        </Card>
      ) : null}

      {frames.length > 0 ? (
        <Card>
          <Text style={styles.label}>Storyboard</Text>
          {frames.map((f) => (
            <View key={f.index} style={styles.frame}>
              <Text style={styles.frameTitle}>
                {f.index + 1}. {f.caption}
              </Text>
              <Text style={styles.body}>{f.detail}</Text>
              <Text style={styles.note}>{f.durationSec}s</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Text style={styles.label}>Ingredients</Text>
        {preview.recipe.ingredients.map((ing, i) => (
          <Text key={i} style={styles.body}>
            • {ing.amount != null ? `${ing.amount} ${ing.unit ?? ''} ` : ''}
            {ing.name}
          </Text>
        ))}
        {preview.recipe.nutrition ? (
          <Text style={styles.note}>
            Per person (estimate): {Math.round(preview.recipe.nutrition.kcal)} kcal
          </Text>
        ) : null}
      </Card>

      {active ? (
        <Button title="Cancel" variant="secondary" loading={busy} onPress={() => run(() => previewApi.cancel(id), load)} />
      ) : (
        <>
          {preview.status === 'succeeded' ? (
            <Button
              title={preview.saved ? 'Remove from saved' : 'Save to library'}
              variant="secondary"
              loading={busy}
              onPress={() => run(() => previewApi.setSaved(id, !preview.saved), load)}
            />
          ) : null}
          <Button
            title="Delete"
            variant="danger"
            loading={busy}
            onPress={() => run(() => previewApi.remove(id), () => router.back())}
          />
        </>
      )}

      <ErrorText message={error} />
    </ScrollView>
  );
}

function statusText(s: string): string {
  switch (s) {
    case 'queued':
      return 'Queued';
    case 'running':
      return 'Working';
    case 'succeeded':
      return 'Ready';
    case 'failed':
      return 'Failed';
    case 'cancelled':
      return 'Cancelled';
    default:
      return s;
  }
}

function toneFor(s: string): 'good' | 'warn' | 'bad' | 'neutral' {
  if (s === 'succeeded') return 'good';
  if (s === 'failed') return 'bad';
  if (s === 'queued' || s === 'running') return 'warn';
  return 'neutral';
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.paper },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  heading: { fontSize: 20, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  note: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  error: { fontSize: 14, color: colors.bad },
  label: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.soft, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.accent },
  frame: { gap: 2, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  frameTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
