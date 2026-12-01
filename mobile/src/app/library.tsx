import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { previewApi } from '../api/endpoints';
import type { PreviewView } from '../api/types';
import { Artwork, EmptyState, ErrorText, Screen, Skeleton, TopBar } from '../components/ui';
import { shortDate, statusMeta } from '../lib/art';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { colors, layout, radius, space, type } from '../lib/theme';

const GAP = space.md;
const PAGE = space.xl;

export default function Library() {
  const [items, setItems] = useState<PreviewView[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  // The Screen column is capped on tablets, so lay the grid out against the same width.
  const pageWidth = Math.min(width, layout.maxContentWidth);
  const columns = pageWidth >= 560 ? 3 : 2;
  const cardWidth = (pageWidth - PAGE * 2 - GAP * (columns - 1)) / columns;

  const load = useCallback(() => {
    setLoading(true);
    return previewApi
      .list(true)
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

  return (
    <Screen header={<TopBar title={t('Library')} subtitle={t('Saved films and recipes')} />}>
      <FlatList
        key={columns}
        data={items ?? []}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        refreshControl={<RefreshControl refreshing={loading && items !== null} onRefresh={load} tintColor={colors.accent} />}
        contentContainerStyle={[styles.content, (items?.length ?? 0) === 0 && styles.contentEmpty]}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.display}>{t('Saved films')}</Text>
            <Text style={styles.lead}>
              {items === null
                ? t('Loading your films…')
                : items.length === 0
                  ? t('Keep the previews you love and find them here, even after the render allowance resets.')
                  : items.length === 1
                    ? t('{n} film kept for later', { n: items.length })
                    : t('{n} films kept for later', { n: items.length })}
            </Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.grid}>
              {Array.from({ length: columns * 2 }).map((_, index) => (
                <Skeleton key={index} width={cardWidth} height={cardWidth * 1.18} radiusValue={radius.lg} />
              ))}
            </View>
          ) : error ? (
            <ErrorText message={error} onRetry={load} />
          ) : (
            <EmptyState
              icon="albums-outline"
              title={t('Nothing saved yet')}
              body={t('Finish a preview, tap Save, and it will live here with its full recipe.')}
              action={t('Create a film')}
              onAction={() => router.push('/analyse')}
            />
          )
        }
        renderItem={({ item }) => {
          const meta = statusMeta(item.status);
          return (
            <Pressable
              onPress={() => router.push(`/preview/${item.id}`)}
              accessibilityRole="button"
              accessibilityLabel={item.recipe.name}
              style={({ pressed }) => [{ width: cardWidth }, pressed && { opacity: 0.85 }]}>
              <View style={styles.artWrap}>
                <Artwork seed={item.recipe.name} rounded={radius.lg} style={styles.art} />
                <LinearGradient
                  colors={['rgba(7,6,5,0)', 'rgba(7,6,5,0.2)', 'rgba(7,6,5,0.9)']}
                  locations={[0, 0.5, 1]}
                  style={[StyleSheet.absoluteFill, { borderRadius: radius.lg }]}
                />
                <View style={styles.artTop}>
                  <View style={styles.statusDotWrap}>
                    <View style={[styles.statusDot, { backgroundColor: toneColor(meta.tone) }]} />
                    <Text style={styles.statusText}>{meta.label}</Text>
                  </View>
                </View>
                {item.status === 'succeeded' ? (
                  <View style={styles.playBadge}>
                    <Ionicons name={item.result?.videoUrl ? 'play' : 'film'} size={15} color={colors.white} />
                  </View>
                ) : null}
                <View style={styles.artCopy}>
                  <Text style={styles.name} numberOfLines={2}>
                    {item.recipe.name}
                  </Text>
                  <Text style={styles.meta}>
                    {t('{n} servings · {date}', { n: item.recipe.servings, date: shortDate(item.createdAt) })}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

function toneColor(tone: 'neutral' | 'good' | 'warn' | 'bad' | 'accent'): string {
  if (tone === 'good') return colors.good;
  if (tone === 'warn') return colors.warn;
  if (tone === 'bad') return colors.bad;
  if (tone === 'accent') return colors.accent;
  return colors.muted;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: PAGE, paddingBottom: space.xxl, gap: GAP },
  contentEmpty: { flexGrow: 1 },
  row: { gap: GAP },
  header: { gap: space.xs, paddingTop: space.xs, paddingBottom: space.sm },
  display: { ...type.display, color: colors.ink },
  lead: { ...type.body, color: colors.muted, maxWidth: 460 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  artWrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card },
  art: { width: '100%', aspectRatio: 0.86 },
  artTop: { position: 'absolute', top: space.sm, left: space.sm },
  statusDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(7,6,5,0.55)',
  },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  statusText: { ...type.tiny, color: colors.inkDim, fontWeight: '600' },
  playBadge: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,6,5,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(248,243,236,0.25)',
  },
  artCopy: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, gap: 2 },
  name: { ...type.bodyStrong, color: colors.white, fontSize: 14, lineHeight: 19 },
  meta: { ...type.tiny, color: colors.inkDim, fontWeight: '500' },
});
