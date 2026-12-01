import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { fridgeApi } from '../../api/endpoints';
import type { FridgeScannedItem, FridgeScanView } from '../../api/types';
import { Button, Card, ErrorText } from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../../lib/pickImage';
import { colors, space } from '../../lib/theme';

type Draft = FridgeScannedItem & { keep: boolean };

export default function Scan() {
  const [photo, setPhoto] = useState<PickedImage | null>(null);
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

  async function readFridge() {
    if (!photo) return;
    setBusy(true);
    setError(null);
    try {
      const result = await fridgeApi.scan(photo.uri, photo.mime);
      setScan(result);
      if (result.status === 'succeeded') {
        setDrafts(result.items.map((i) => ({ ...i, keep: true })));
      } else {
        setError(result.error ?? 'We could not read this photo. Try again with better light.');
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!scan) return;
    const items = drafts
      .filter((d) => d.keep && d.name.trim())
      .map((d) => ({ name: d.name.trim(), category: d.category, quantity: d.quantity.trim() || '1' }));
    if (items.length === 0) {
      setError('Keep at least one item to save.');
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

  function update(i: number, patch: Partial<Draft>) {
    setDrafts((arr) => arr.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Card>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.muted}>No photo yet</Text>
          </View>
        )}
      </Card>

      <Button
        title={picking === 'camera' ? 'Opening camera…' : 'Take a photo'}
        variant="secondary"
        onPress={() => choose('camera')}
        disabled={busy || picking !== null}
        loading={picking === 'camera'}
      />
      <Button
        title={picking === 'library' ? 'Opening photos…' : 'Choose from library'}
        variant="secondary"
        onPress={() => choose('library')}
        disabled={busy || picking !== null}
        loading={picking === 'library'}
      />
      <Button
        title="Read my fridge"
        onPress={readFridge}
        disabled={!photo || busy || picking !== null}
        loading={busy && !scan}
      />

      <ErrorText message={error} />

      {drafts.length > 0 ? (
        <Card>
          <Text style={styles.heading}>Check what we found</Text>
          <Text style={styles.muted}>
            Edit names or quantities, and untick anything that is wrong. Nothing is saved until you confirm.
          </Text>
          {drafts.map((d, i) => (
            <View key={i} style={[styles.draft, !d.keep && styles.dropped]}>
              <TextInput style={styles.input} value={d.name} onChangeText={(t) => update(i, { name: t })} maxLength={50} />
              <TextInput
                style={styles.input}
                value={d.quantity}
                onChangeText={(t) => update(i, { quantity: t })}
                maxLength={40}
                placeholder="quantity"
                placeholderTextColor={colors.muted}
              />
              <Text style={styles.toggle} onPress={() => update(i, { keep: !d.keep })} accessibilityRole="button">
                {d.keep ? 'Keep this item' : 'Left out'}
              </Text>
            </View>
          ))}
          <Button title="Save to fridge" onPress={save} loading={busy} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.md },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.soft },
  empty: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  muted: { color: colors.muted, fontSize: 13 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.ink },
  draft: { gap: space.sm, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  dropped: { opacity: 0.45 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.card,
  },
  toggle: { color: colors.accentDark, fontWeight: '600', fontSize: 14 },
});
