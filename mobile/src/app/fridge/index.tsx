import { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { fridgeApi } from '../../api/endpoints';
import type { DishIdea, FridgeItem } from '../../api/types';
import { Button, Card, ErrorText, Pill, Screen } from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { colors, space } from '../../lib/theme';

export default function Fridge() {
  const [items, setItems] = useState<FridgeItem[]>([]);
  const [ideas, setIdeas] = useState<DishIdea[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    return fridgeApi
      .list()
      .then((list) => {
        setItems(list);
        setError(null);
      })
      .catch((e) => setError(messageFor(e)))
      .finally(() => setLoading(false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  async function markUsed(item: FridgeItem) {
    setBusy(true);
    try {
      await fridgeApi.markUsed(item.id);
      setIdeas(null);
      await reload();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  async function getIdeas() {
    setBusy(true);
    setError(null);
    try {
      const res = await fridgeApi.ideas();
      setIdeas(res.ideas);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <View style={styles.actions}>
        <Button title="Scan fridge" onPress={() => router.push('/fridge/scan')} />
        <Button title="Dish ideas" variant="secondary" onPress={getIdeas} disabled={items.length === 0} loading={busy} />
      </View>
      <ErrorText message={error} />

      {ideas ? (
        <Card>
          <Text style={styles.heading}>Ideas from your fridge</Text>
          {ideas.map((idea) => (
            <View key={idea.name} style={styles.idea}>
              <Text style={styles.itemName}>{idea.name}</Text>
              <Text style={styles.note}>{idea.why}</Text>
              <Text style={styles.note}>
                Uses: {idea.usesItems.join(', ')} · Also needs: {idea.extraIngredients.join(', ')} · {idea.minutes} min
              </Text>
            </View>
          ))}
          <Text style={styles.disclaimer}>Ideas are suggestions. Check food safety before eating.</Text>
        </Card>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ gap: space.md, paddingBottom: space.xl }}
        ListEmptyComponent={
          loading ? undefined : (
            <Text style={styles.empty}>Your fridge is empty. Scan it to add items.</Text>
          )
        }
        renderItem={({ item }) => (
          <Card>
            <View style={styles.row}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Pill
                text={item.expired ? 'Past date' : `${item.daysLeft} day${item.daysLeft === 1 ? '' : 's'} left`}
                tone={item.expired ? 'bad' : item.daysLeft <= 2 ? 'warn' : 'good'}
              />
            </View>
            <Text style={styles.note}>
              {item.quantity} · {item.category} · in fridge {item.daysInFridge} day{item.daysInFridge === 1 ? '' : 's'}
            </Text>
            <Button
              title="Used up / thrown away"
              variant="secondary"
              disabled={busy}
              onPress={() =>
                Alert.alert('Remove item?', `Mark ${item.name} as used or thrown away?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => markUsed(item) },
                ])
              }
            />
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  heading: { fontSize: 17, fontWeight: '700', color: colors.ink },
  itemName: { fontSize: 16, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  note: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  disclaimer: { fontSize: 12, color: colors.warn },
  idea: { gap: 2, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  empty: { color: colors.muted, textAlign: 'center', marginTop: space.xl },
});
