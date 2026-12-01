import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { recognitionApi } from '../api/endpoints';
import { Button, Card, ErrorText } from '../components/ui';
import { pickFromCamera, pickFromLibrary, type PickedImage } from '../lib/pickImage';
import { messageFor } from '../lib/errors';
import { colors, space } from '../lib/theme';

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
        title="Identify this dish"
        onPress={analyse}
        disabled={!photo || picking !== null}
        loading={busy}
      />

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
