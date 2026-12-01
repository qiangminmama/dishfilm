import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { previewApi } from '../api/endpoints';
import type { PreviewView } from '../api/types';
import { Card, ErrorText, Pill, Screen } from '../components/ui';
import { messageFor } from '../lib/errors';
import { colors, space } from '../lib/theme';

export default function Library() {
  const [items, setItems] = useState<PreviewView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reload each time the screen comes into focus, so a save made on the preview screen shows here.
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      previewApi
        .list(true)
        .then((list) => {
          setItems(list);
          setError(null);
        })
        .catch((e) => setError(messageFor(e)))
        .finally(() => setLoading(false));
    }, []),
  );

  return (
    <Screen>
      <ErrorText message={error} />
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ gap: space.md, paddingBottom: space.lg }}
        ListEmptyComponent={
          loading ? undefined : <Text style={styles.empty}>No saved previews yet. Save one from its preview screen.</Text>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/preview/${item.id}`)} accessibilityRole="button">
            <Card>
              <View style={styles.row}>
                <Text style={styles.title}>{item.recipe.name}</Text>
                <Pill text="Saved" tone="good" />
              </View>
              <Text style={styles.note}>
                {item.recipe.servings} servings · {item.recipe.unit} · {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  note: { fontSize: 13, color: colors.muted },
  empty: { color: colors.muted, textAlign: 'center', marginTop: space.xl },
});
