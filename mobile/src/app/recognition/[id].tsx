import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { recognitionApi } from '../../api/endpoints';
import type { RecognitionView } from '../../api/types';
import { Button, Card, ErrorText, Pill } from '../../components/ui';
import { messageFor } from '../../lib/errors';
import { colors, space } from '../../lib/theme';
import { useOptions } from '../../lib/useOptions';

export default function Recognition() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { options } = useOptions();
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
    recognitionApi
      .get(id)
      .then((r) => {
        setRec(r);
        if (r.dish) {
          setName(r.dish.dishName);
          setIngredients(r.dish.ingredients.map((i) => i.name));
          setServings(r.dish.baseServings);
        }
      })
      .catch((e) => setLoadError(messageFor(e)));
  }, [id]);

  useEffect(() => {
    if (!options) return;
    setKitchen((k) => k || options.kitchens[0]);
    setHost((h) => h || options.hosts[0]);
    setVoice((v) => v || options.voices[0]);
  }, [options]);

  if (loadError) {
    return <Centered text={loadError} />;
  }
  if (!rec) {
    return <Centered text="Loading…" />;
  }
  if (rec.status !== 'succeeded' || !rec.dish) {
    return <Centered text={rec.error ?? 'We could not identify this dish.'} />;
  }

  const dish = rec.dish;
  const { perServing } = dish;

  async function startPreview() {
    if (!options) return;
    setBusy(true);
    setError(null);
    try {
      const preview = await recognitionApi.preview(id, {
        name: name.trim(),
        ingredientNames: ingredients,
        servings,
        unit,
        kitchen,
        host,
        voice,
      });
      router.replace(`/preview/${preview.id}`);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: dish.dishName }} />

      <Card>
        <View style={styles.row}>
          <Text style={styles.heading}>{dish.dishName}</Text>
          <Pill text={`${Math.round(dish.confidence * 100)}% sure`} tone={dish.confidence >= 0.7 ? 'good' : 'warn'} />
        </View>
        <Text style={styles.body}>
          Per person (estimate): {Math.round(perServing.kcal)} kcal · protein {Math.round(perServing.proteinG)} g ·
          fat {Math.round(perServing.fatG)} g · carbs {Math.round(perServing.carbsG)} g
        </Text>
        <Text style={styles.note}>Nutrition is estimated from the photo, not a lab measurement.</Text>
      </Card>

      <Card>
        <Text style={styles.label}>Dish name</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={70} />

        <Text style={styles.label}>Servings: {servings}</Text>
        <Stepper value={servings} min={options?.servings.min ?? 1} max={options?.servings.max ?? 12} onChange={setServings} />

        <Text style={styles.label}>Units</Text>
        <Choice options={options?.units ?? ['US', 'Metric']} value={unit} onChange={setUnit} />
      </Card>

      <Card>
        <Text style={styles.label}>Ingredients (edit to correct)</Text>
        {ingredients.map((ing, i) => (
          <TextInput
            key={i}
            style={styles.input}
            value={ing}
            maxLength={50}
            onChangeText={(t) => setIngredients((arr) => arr.map((x, j) => (j === i ? t : x)))}
          />
        ))}
        <Text style={styles.note}>Amounts are scaled to your servings. Remove a line to drop it.</Text>
      </Card>

      <Card>
        <Text style={styles.label}>Video style</Text>
        <Choice options={options?.kitchens ?? []} value={kitchen} onChange={setKitchen} />
        <Text style={styles.label}>Host</Text>
        <Choice options={options?.hosts ?? []} value={host} onChange={setHost} />
        <Text style={styles.label}>Narration voice</Text>
        <Choice options={options?.voices ?? []} value={voice} onChange={setVoice} />
      </Card>

      <Button title="Create video preview" onPress={startPreview} loading={busy} disabled={!name.trim() || ingredients.length === 0} />
      <ErrorText message={error} />
    </ScrollView>
  );
}

function Centered({ text }: { text: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.row}>
      <Button title="−" variant="secondary" onPress={() => onChange(Math.max(min, value - 1))} disabled={value <= min} />
      <Text style={styles.heading}>{value}</Text>
      <Button title="+" variant="secondary" onPress={() => onChange(Math.min(max, value + 1))} disabled={value >= max} />
    </View>
  );
}

function Choice({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Text
          key={o}
          onPress={() => onChange(o)}
          style={[styles.chip, o === value && styles.chipOn]}
          accessibilityRole="button">
          {o}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.lg, gap: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.paper },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  heading: { fontSize: 20, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  body: { fontSize: 14, color: colors.ink, lineHeight: 20 },
  note: { fontSize: 12, color: colors.muted },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: space.sm },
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    overflow: 'hidden',
  },
  chipOn: { backgroundColor: colors.soft, borderColor: colors.accent, color: colors.accentDark },
});
