import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fridgeApi } from '../../api/endpoints';
import type { DishIdea, FridgeItem } from '../../api/types';
import {
  Artwork,
  Button,
  Card,
  ErrorText,
  IconButton,
  Pill,
  Screen,
  SectionHeader,
  Skeleton,
  TopBar,
} from '../../components/ui';
import { categoryEmoji, dishEmoji } from '../../lib/art';
import { messageFor } from '../../lib/errors';
import { t } from '../../lib/i18n';
import { colors, gradients, radius, space, type } from '../../lib/theme';

export default function Fridge() {
  const [items, setItems] = useState<FridgeItem[] | null>(null);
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
      .catch((e) => {
        setError(messageFor(e));
        setItems((current) => current ?? []);
      })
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

  const list = items ?? [];
  const expiring = list.filter((item) => !item.expired && item.daysLeft <= 2).length;
  const expired = list.filter((item) => item.expired).length;

  return (
    <Screen
      scroll
      header={
        <TopBar
          title={t('My fridge')}
          subtitle={
            items === null
              ? t('Loading…')
              : list.length === 1
                ? t('{n} item tracked', { n: list.length })
                : t('{n} items tracked', { n: list.length })
          }
          back
          right={
            <IconButton name="add" tone="accent" label={t('Scan fridge')} onPress={() => router.push('/fridge/scan')} />
          }
        />
      }
      refreshControl={<RefreshControl refreshing={loading && items !== null} onRefresh={reload} tintColor={colors.accent} />}
      contentContainerStyle={styles.content}>
      <View style={styles.statsRow}>
        <StatCard value={list.length} label={t('Items')} tint={colors.ink} />
        <StatCard value={expiring} label={t('Use soon')} tint={colors.warn} />
        <StatCard value={expired} label={t('Past date')} tint={colors.bad} />
      </View>

      <Pressable
        onPress={() => router.push('/fridge/scan')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.scanCard, pressed && { opacity: 0.9 }]}>
        <LinearGradient
          colors={[...gradients.dusk]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.scanGlow} />
        <View style={styles.scanContent}>
          <View style={styles.scanIcon}>
            <Ionicons name="scan" size={22} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.scanKicker}>{t('One photo')}</Text>
            <Text style={styles.scanTitle}>{t('Scan a shelf')}</Text>
            <Text style={styles.scanBody}>{t('We suggest what is inside and estimate shelf life — you confirm the list.')}</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={colors.inkDim} />
        </View>
      </Pressable>

      <ErrorText message={error} onRetry={reload} />

      {items === null ? (
        <View style={styles.skeletons}>
          <Skeleton height={92} radiusValue={radius.lg} />
          <Skeleton height={92} radiusValue={radius.lg} />
          <Skeleton height={92} radiusValue={radius.lg} />
        </View>
      ) : list.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyEmoji}>🧺</Text>
          </View>
          <Text style={styles.emptyTitle}>{t('Your fridge is empty')}</Text>
          <Text style={styles.emptyBody}>
            {t('Scan a shelf and DishFilm keeps an eye on what you have, what is about to expire and what to cook next.')}
          </Text>
          <Button title={t('Scan my fridge')} icon="camera" onPress={() => router.push('/fridge/scan')} />
        </Card>
      ) : (
        <Card style={styles.listCard}>
          {list.map((item, index) => (
            <View key={item.id} style={[styles.itemRow, index > 0 && styles.itemBorder]}>
              <View style={styles.itemEmoji}>
                <Text style={styles.itemEmojiText}>{categoryEmoji(item.category)}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.itemName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.itemMeta}>
                  {item.quantity ? `${item.quantity} · ` : ''}{t(item.category)}
                </Text>
              </View>
              <Pill
                text={
                  item.expired
                    ? t('Past date')
                    : item.daysLeft === 0
                      ? t('Today')
                      : t('{n}d left', { n: item.daysLeft })
                }
                tone={item.expired ? 'bad' : item.daysLeft <= 2 ? 'warn' : 'good'}
              />
              <Pressable
                disabled={busy}
                onPress={() =>
                  Alert.alert(t('Remove item?'), t('Mark {name} as used or thrown away?', { name: item.name }), [
                    { text: t('Cancel'), style: 'cancel' },
                    { text: t('Remove'), style: 'destructive', onPress: () => markUsed(item) },
                  ])
                }
                accessibilityRole="button"
                accessibilityLabel={t('Remove {name}', { name: item.name })}
                hitSlop={8}
                style={({ pressed }) => [styles.usedButton, pressed && { opacity: 0.6 }]}>
                <Ionicons name="checkmark" size={16} color={colors.good} />
              </Pressable>
            </View>
          ))}
        </Card>
      )}

      <SectionHeader
        title={t("Tonight's ideas")}
        caption={t('Cook from what you already have')}
        action={list.length > 0 ? (ideas ? t('Refresh') : t('Suggest')) : undefined}
        onAction={list.length > 0 ? getIdeas : undefined}
      />

      {ideas === null ? (
        <Card style={styles.ideasPrompt}>
          <View style={styles.ideaIcon}>
            <Ionicons name="restaurant-outline" size={20} color={colors.gold} />
          </View>
          <Text style={styles.ideasTitle}>{t('What can I make tonight?')}</Text>
          <Text style={styles.ideasBody}>
            {t('We match your fridge against quick dishes, then tell you what (if anything) you still need to buy.')}
          </Text>
          <Button
            title={busy ? t('Thinking…') : t('Suggest dishes')}
            variant="secondary"
            icon="sparkles"
            loading={busy}
            disabled={list.length === 0}
            onPress={getIdeas}
          />
          {list.length === 0 ? <Text style={styles.ideaFine}>{t('Add a few items first.')}</Text> : null}
        </Card>
      ) : (
        <View style={styles.ideaList}>
          {ideas.map((idea) => (
            <Card key={idea.name} style={styles.ideaCard}>
              <View style={styles.ideaTop}>
                <Artwork seed={idea.name} size={46} rounded={14} />
                <View style={styles.flex}>
                  <Text style={styles.ideaName}>{idea.name}</Text>
                  <Text style={styles.ideaMeta}>
                    {t('{minutes} min · {servings} servings', { minutes: idea.minutes, servings: idea.servings })}
                  </Text>
                </View>
                <Text style={styles.ideaEmoji}>{dishEmoji(idea.name)}</Text>
              </View>
              <Text style={styles.ideasBody}>{idea.why}</Text>
              <View style={styles.usesRow}>
                {idea.usesItems.slice(0, 4).map((name) => (
                  <Pill key={name} text={name} tone="good" />
                ))}
                {idea.extraIngredients.map((name) => (
                  <Pill key={name} text={`+ ${name}`} tone="neutral" />
                ))}
              </View>
            </Card>
          ))}
          <Text style={styles.disclaimer}>{t('Ideas are suggestions. Check food safety before eating.')}</Text>
        </View>
      )}
    </Screen>
  );
}

function StatCard({ value, label, tint }: { value: number; label: string; tint: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color: tint }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: space.xxxl },
  statsRow: { flexDirection: 'row', gap: space.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.glass,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.md,
    gap: 1,
  },
  statValue: { ...type.title },
  statLabel: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.6 },
  scanCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    overflow: 'hidden',
  },
  scanGlow: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255,122,69,0.16)',
    right: -40,
    top: -60,
  },
  scanContent: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  scanIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.35)',
  },
  scanKicker: { ...type.kicker, color: colors.gold },
  scanTitle: { ...type.heading, color: colors.ink, marginTop: 1 },
  scanBody: { ...type.small, color: colors.muted, marginTop: 2, maxWidth: 320 },
  skeletons: { gap: space.md },
  emptyCard: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginBottom: space.xs,
  },
  emptyEmoji: { fontSize: 28 },
  emptyTitle: { ...type.heading, color: colors.ink, textAlign: 'center' },
  emptyBody: { ...type.small, color: colors.muted, textAlign: 'center', maxWidth: 280, marginBottom: space.sm },
  listCard: { gap: 0, paddingVertical: 0, paddingHorizontal: 0 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  itemBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  itemEmoji: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
  },
  itemEmojiText: { fontSize: 18 },
  itemName: { ...type.bodyStrong, color: colors.ink },
  itemMeta: { ...type.tiny, color: colors.faint, fontWeight: '500', marginTop: 1 },
  usedButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(91,211,154,0.12)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(91,211,154,0.3)',
  },
  ideasPrompt: { gap: space.md, alignItems: 'flex-start' },
  ideaIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(243,194,122,0.12)',
  },
  ideasTitle: { ...type.heading, color: colors.ink },
  ideasBody: { ...type.small, color: colors.muted, lineHeight: 20 },
  ideaFine: { ...type.tiny, color: colors.faint },
  ideaList: { gap: space.md },
  ideaCard: { gap: space.md },
  ideaTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ideaName: { ...type.bodyStrong, color: colors.ink },
  ideaMeta: { ...type.tiny, color: colors.faint, fontWeight: '500', marginTop: 2 },
  ideaEmoji: { fontSize: 22 },
  usesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  disclaimer: { ...type.tiny, color: colors.warn, textAlign: 'center', fontWeight: '500' },
});
