import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { previewApi } from '../api/endpoints';
import type { PreviewView } from '../api/types';
import { Artwork, EmptyState, ErrorText, Screen, Skeleton } from '../components/ui';
import { shortDate, statusMeta } from '../lib/art';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { colors, layout, radius, space, type } from '../lib/theme';

type Filter = 'all' | 'saved' | 'recent' | 'ready' | 'working' | 'unfinished';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'saved', label: 'Saved' },
  { key: 'recent', label: 'Recently' },
  { key: 'ready', label: 'Ready' },
  { key: 'working', label: 'Rendering' },
  { key: 'unfinished', label: 'Unfinished' },
];

/** Card heights cycle so the two columns stay deliberately uneven. */
const RATIOS = [1.34, 1.12, 1.2, 1.44, 1.06, 1.26];

export default function Library() {
  const [items, setItems] = useState<PreviewView[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const tablet = width >= 700;
  const columnCount = tablet ? 3 : 2;

  const contentWidth = Math.min(width, tablet ? 880 : layout.phoneWidth);
  const cardWidth = (contentWidth - space.lg * 2 - space.md * (columnCount - 1)) / columnCount;

  const load = useCallback(() => {
    setLoading(true);
    return previewApi
      .list(false)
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
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const list = items ?? [];
    switch (filter) {
      case 'saved':
        return list.filter((item) => item.saved);
      case 'recent':
        return list.slice(0, 8);
      case 'ready':
        return list.filter((item) => item.status === 'succeeded');
      case 'working':
        return list.filter((item) => item.status === 'running' || item.status === 'queued');
      case 'unfinished':
        return list.filter((item) => item.status === 'failed' || item.status === 'cancelled');
      default:
        return list;
    }
  }, [items, filter]);

  const columns = useMemo(
    () =>
      Array.from({ length: columnCount }, (_, column) =>
        filtered
          .map((item, index) => ({ item, index }))
          .filter(({ index }) => index % columnCount === column),
      ),
    [filtered, columnCount],
  );

  const toggleSaved = useCallback(async (item: PreviewView) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      const next = await previewApi.setSaved(item.id, !item.saved);
      setItems((current) => current?.map((entry) => (entry.id === next.id ? next : entry)) ?? null);
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusyId(null);
    }
  }, [busyId]);

  const refreshing = loading && items !== null;

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.accent} />}>
      <View style={[styles.inner, { width: contentWidth }]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text style={styles.title}>{t('Library')}</Text>
            <Text style={styles.sub}>
              {items === null
                ? t('Loading your films…')
                : `${t('Your kitchen studio')} · ${t('{n} films', { n: items.length })}`}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/analyse')}
            accessibilityRole="button"
            accessibilityLabel={t('Create a film')}
            style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}>
            <Ionicons name="add" size={22} color="#2A1206" />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catScroll}
          contentContainerStyle={styles.cats}>
          {FILTERS.map((entry) => {
            const active = entry.key === filter;
            return (
              <Pressable
                key={entry.key}
                onPress={() => setFilter(entry.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={styles.catButton}>
                <Text style={[styles.cat, active && styles.catActive]}>{t(entry.label)}</Text>
                <View style={[styles.catLine, active && styles.catLineActive]} />
              </Pressable>
            );
          })}
        </ScrollView>

        {items === null && loading ? (
          <View style={styles.columns}>
            {Array.from({ length: columnCount }, (_, column) => (
              <View key={column} style={styles.column}>
                {[0, 1, 2].map((row) => (
                  <Skeleton
                    key={row}
                    width={cardWidth}
                    height={cardWidth * RATIOS[(row * columnCount + column) % RATIOS.length]}
                    radiusValue={radius.card}
                  />
                ))}
              </View>
            ))}
          </View>
        ) : error && (items?.length ?? 0) === 0 ? (
          <ErrorText message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={items?.length ? 'options-outline' : 'albums-outline'}
            title={items?.length ? t('No films here yet') : t('Nothing saved yet')}
            body={items?.length ? t('Try another filter') : t('Finish a preview, tap Save, and it will live here with its full recipe.')}
            action={items?.length ? t('All') : t('Create a film')}
            onAction={() => {
              if (items?.length) setFilter('all');
              else router.push('/analyse');
            }}
          />
        ) : (
          <View style={styles.columns}>
            {columns.map((column, columnIndex) => (
              <View key={columnIndex} style={styles.column}>
                {column.map(({ item, index }) => (
                  <PreviewCard
                    key={item.id}
                    preview={item}
                    width={cardWidth}
                    height={cardWidth * RATIOS[index % RATIOS.length]}
                    busy={busyId === item.id}
                    onOpen={() => router.push(`/preview/${item.id}`)}
                    onToggleSaved={() => toggleSaved(item)}
                  />
                ))}
              </View>
            ))}
          </View>
        )}

        {error && (items?.length ?? 0) > 0 ? <ErrorText message={error} /> : null}
      </View>
    </Screen>
  );
}

function PreviewCard({
  preview,
  width,
  height,
  busy,
  onOpen,
  onToggleSaved,
}: {
  preview: PreviewView;
  width: number;
  height: number;
  busy: boolean;
  onOpen: () => void;
  onToggleSaved: () => void;
}) {
  const meta = statusMeta(preview.status);
  const total = preview.result?.storyboard.reduce((sum, frame) => sum + frame.durationSec, 0) ?? 0;
  const badge = total > 0 ? clock(total) : preview.status === 'succeeded' ? t('Film') : `${preview.progress}%`;
  const working = preview.status === 'running' || preview.status === 'queued';
  const tag = preview.status === 'succeeded' ? t(dishTag(preview.recipe.name)) : meta.label;

  return (
    <View style={[styles.cardShell, { width, height }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={preview.recipe.name}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
        <Artwork seed={preview.recipe.name} rounded={0} style={StyleSheet.absoluteFill} emojiSize={54} />
        <LinearGradient
          colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.84)']}
          locations={[0, 0.34, 0.52, 1]}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />

        <View style={styles.cardTop}>
          <View style={[styles.tag, preview.status !== 'succeeded' && styles.tagAccent]}>
            <Text style={[styles.tagText, preview.status !== 'succeeded' && styles.tagTextAccent]}>{tag}</Text>
          </View>
          <View style={styles.duration}>
            <Text style={styles.durationText}>{badge}</Text>
          </View>
        </View>

        <View style={styles.cardCopy}>
          <Text style={styles.cardName} numberOfLines={2}>
            {preview.recipe.name}
          </Text>
          <View style={styles.cardMetaRow}>
            <Ionicons name={preview.result?.videoUrl ? 'play' : 'film-outline'} size={9} color="rgba(255,255,255,0.7)" />
            <Text style={styles.cardMeta} numberOfLines={1}>
              {t('{n} servings · {date}', { n: preview.recipe.servings, date: shortDate(preview.createdAt) })}
            </Text>
          </View>
        </View>

        {working ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.max(4, Math.min(100, preview.progress))}%` }]} />
          </View>
        ) : null}
      </Pressable>

      <Pressable
        onPress={onToggleSaved}
        disabled={busy}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={preview.saved ? t('Remove from library') : t('Save to library')}
        style={({ pressed }) => [styles.star, pressed && { opacity: 0.6 }]}>
        <Ionicons
          name={preview.saved ? 'star' : 'star-outline'}
          size={14}
          color={preview.saved ? colors.gold : 'rgba(255,255,255,0.86)'}
        />
      </Pressable>
    </View>
  );
}

function dishTag(name: string): string {
  const value = name.toLowerCase();
  if (/chicken|steak|beef|pork|lamb|duck|鸡|牛|猪|羊|肉/.test(value)) return 'Meat';
  if (/salmon|fish|shrimp|prawn|seafood|tuna|cod|鱼|虾|蟹|海鲜/.test(value)) return 'Seafood';
  if (/pasta|noodle|ramen|udon|rice|risotto|面|饭|意面/.test(value)) return 'Pasta';
  if (/salad|vegetable|veggie|bowl|greens|菜|蔬|沙拉|碗/.test(value)) return 'Veggie';
  if (/pudding|cake|dessert|sweet|caramel|布丁|蛋糕|甜|焦糖/.test(value)) return 'Dessert';
  return 'Food';
}

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  content: { padding: 0, paddingBottom: 120, gap: 0 },
  inner: { alignSelf: 'center', paddingHorizontal: space.lg },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: space.sm,
    paddingBottom: space.xs,
  },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -1.1, color: colors.ink },
  sub: { ...type.small, color: colors.faint, marginTop: 4, letterSpacing: 0.2 },
  newButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.32,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },

  catScroll: { marginTop: space.lg, marginHorizontal: -space.lg },
  cats: { paddingHorizontal: space.lg, gap: 22 },
  catButton: { alignItems: 'center', paddingBottom: 8 },
  cat: { fontSize: 13, color: colors.faint },
  catActive: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  catLine: { marginTop: 7, width: 15, height: 2.5, borderRadius: 2, backgroundColor: 'transparent' },
  catLineActive: { backgroundColor: colors.accent },

  columns: { flexDirection: 'row', gap: space.md, marginTop: space.md, alignItems: 'flex-start' },
  column: { flex: 1, gap: space.md },
  cardShell: { borderRadius: radius.card, backgroundColor: colors.card },
  card: {
    flex: 1,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  cardPressed: { opacity: 0.86 },
  cardTop: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    right: space.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  duration: {
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  tag: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: 'rgba(0,0,0,0.42)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  tagAccent: {
    backgroundColor: 'rgba(255,122,69,0.2)',
    borderColor: 'rgba(255,122,69,0.42)',
  },
  tagText: { fontSize: 8.5, fontWeight: '600', color: 'rgba(255,255,255,0.88)', letterSpacing: 0.2 },
  tagTextAccent: { color: colors.accent },
  durationText: { fontSize: 9.5, fontWeight: '700', color: 'rgba(255,255,255,0.92)', letterSpacing: 0.2 },
  cardCopy: { position: 'absolute', left: 9, right: 9, bottom: 9, gap: 3 },
  cardName: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.white, letterSpacing: 0.1 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 18 },
  cardMeta: { fontSize: 9, color: 'rgba(255,255,255,0.68)' },
  star: {
    position: 'absolute',
    right: 9,
    bottom: 9,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  progressFill: { height: 2, backgroundColor: colors.accent },
});
