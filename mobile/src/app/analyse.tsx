import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { recognitionApi } from '../api/endpoints';
import { Button, Card, ErrorText, Screen } from '../components/ui';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../lib/pickImage';
import { messageFor } from '../lib/errors';
import { colors, space } from '../lib/theme';

export default function Analyse() {
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function choose(source: 'library' | 'camera') {
    setError(null);
    try {
      const picked = source === 'library' ? await pickFromLibrary() : await pickFromCamera();
      if (picked) setPhoto(picked);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function analyse() {
    if (!photo) return;
    setBusy(true);
    setError(null);
    try {
      const result = await recognitionApi.analyse(photo.uri, photo.mime);
      if (result.status === 'succeeded') {
        router.replace(`/recognition/${result.id}`);
      } else {
        setError(result.error ?? 'We could not identify this dish. Try a clearer photo.');
      }
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Card>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={styles.photo} contentFit="cover" />
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No photo yet</Text>
          </View>
        )}
      </Card>

      <Button title="Take a photo" variant="secondary" onPress={() => choose('camera')} disabled={busy} />
      <Button title="Choose from library" variant="secondary" onPress={() => choose('library')} disabled={busy} />
      <Button title="Identify this dish" onPress={analyse} disabled={!photo} loading={busy} />

      <Text style={styles.hint}>
        Analysis takes a few seconds. Nutrition is an estimate per person, not a lab result.
      </Text>
      <ErrorText message={error} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.md },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.soft },
  empty: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.muted },
  hint: { color: colors.muted, fontSize: 13, textAlign: 'center' },
});
