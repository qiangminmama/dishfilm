import { useCallback, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { accountApi, previewApi } from '../api/endpoints';
import type { Me, PreviewView } from '../api/types';
import {
  Artwork,
  Button,
  Card,
  Pill,
  Screen,
  SectionHeader,
  Skeleton,
  UsageMeter,
  type IconName,
} from '../components/ui';
import { heroImage, shortDate, statusMeta } from '../lib/art';
import { BILLING_SUPPORTED } from '../lib/billing';
import { t } from '../lib/i18n';
import { colors, radius, shadow, space, type } from '../lib/theme';

export default function Home() {
  const [me, setMe] = useState<Me | null>(null);
  const [previews, setPreviews] = useState<PreviewView[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      accountApi.me().then(setMe).catch(() => setMe(null));
      previewApi
        .list(false)
        .then((list) => setPreviews(list))
        .catch(() => setPreviews([]));
    }, []),
  );

  const saved = previews?.filter((p) => p.saved).length ?? 0;
  const recent = (previews ?? []).slice(0, 6);

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Image source={heroImage} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          colors={['rgba(11,10,9,0.55)', 'rgba(11,10,9,0.12)', 'rgba(11,10,9,0.55)', colors.bg]}
          locations={[0, 0.22, 0.52, 0.98]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroTop}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Ionicons name="flame" size={15} color="#1A0E09" />
            </View>
            <Text style={styles.brandText}>DISHFILM</Text>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel={t('Open profile')}
            style={({ pressed }) => [styles.planPill, pressed && { opacity: 0.7 }]}>
            <Ionicons
              name={me?.plan === 'pro' ? 'sparkles' : 'person-outline'}
              size={12}
              color={me?.plan === 'pro' ? colors.gold : colors.inkDim}
            />
            <Text style={styles.planPillText}>{me?.plan === 'pro' ? t('Pro') : t('Free plan')}</Text>
          </Pressable>
        </View>

        <View style={styles.heroCopy}>
          <Text style={styles.heroKicker}>{t('Photo · recipe · film')}</Text>
          <Text style={styles.heroTitle}>{t('What are we cooking?')}</Text>
          <Text style={styles.heroBody}>
            {t('Snap one photo. DishFilm writes the recipe, counts the nutrition and renders a short food film.')}
          </Text>
          <Button
            title={t('Start with a photo')}
            size="lg"
            icon="camera"
            onPress={() => router.push('/analyse')}
            style={styles.heroCta}
          />
        </View>
      </View>

      <View style={styles.toolRow}>
        <ToolCard
          icon="snow-outline"
          title={t('My fridge')}
          caption={t('Track what you have')}
          onPress={() => router.push('/fridge')}
        />
        <ToolCard
          icon="albums-outline"
          title={t('Saved films')}
          caption={saved > 0 ? t('{n} kept', { n: saved }) : t('Nothing saved yet')}
          onPress={() => router.push('/library')}
        />
      </View>

      <Card style={styles.planCard}>
        <View style={styles.planTop}>
          <View style={styles.flex}>
            <Text style={styles.cardKicker}>{t('This month')}</Text>
            <Text style={styles.cardTitle}>{me?.plan === 'pro' ? t('DishFilm Pro') : t('Free plan')}</Text>
          </View>
          <Pill
            text={me?.plan === 'pro' ? t('Pro') : t('Free')}
            tone={me?.plan === 'pro' ? 'good' : 'neutral'}
            icon={me?.plan === 'pro' ? 'sparkles' : undefined}
          />
        </View>

        {me ? (
          <View style={styles.meters}>
            <UsageMeter icon="videocam-outline" label={t('Video previews')} used={me.previews.used} limit={me.previews.limit} />
            <UsageMeter
              icon="scan-outline"
              label={t('Photo analyses')}
              used={me.recognitions.used}
              limit={me.recognitions.limit}
            />
          </View>
        ) : (
          <View style={styles.meters}>
            <Skeleton height={14} width="55%" />
            <Skeleton height={6} />
            <Skeleton height={14} width="45%" />
            <Skeleton height={6} />
          </View>
        )}

        {BILLING_SUPPORTED ? (
          <Button
            title={me?.plan === 'pro' ? t('Manage subscription') : t('Unlock more with Pro')}
            variant={me?.plan === 'pro' ? 'secondary' : 'primary'}
            icon={me?.plan === 'pro' ? 'settings-outline' : 'sparkles'}
            size="sm"
            onPress={() => router.push(me?.plan === 'pro' ? '/settings' : '/paywall')}
          />
        ) : (
          <Text style={styles.fine}>{t('Pro subscriptions are available in the iOS app.')}</Text>
        )}
      </Card>

      <SectionHeader
        title={t('Recent films')}
        caption={recent.length > 0 ? t('Pick up where you left off') : undefined}
        action={t('Library')}
        onAction={() => router.push('/library')}
      />

      {previews === null ? (
        <View style={styles.recentRow}>
          <Skeleton height={168} width={168} radiusValue={radius.lg} />
          <Skeleton height={168} width={168} radiusValue={radius.lg} />
        </View>
      ) : recent.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="film-outline" size={22} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.emptyTitle}>{t('Your first film starts with one photo')}</Text>
            <Text style={styles.emptyBody}>
              {t('Dinner, leftovers, a fridge raid — we will make it look cinematic.')}
            </Text>
          </View>
        </Card>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.recentScroll}
          contentContainerStyle={styles.recentRow}>
          {recent.map((item) => (
            <RecentCard key={item.id} preview={item} />
          ))}
        </ScrollView>
      )}

      <Pressable
        onPress={() => router.push('/fridge')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.fridgeStrip, pressed && { opacity: 0.85 }]}>
        <LinearGradient
          colors={['rgba(52,43,35,0.74)', 'rgba(22,18,15,0.62)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.fridgeIcon}>
          <Ionicons name="snow" size={20} color={colors.sage} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.fridgeTitle}>{t('What is in the fridge?')}</Text>
          <Text style={styles.fridgeBody}>{t('Scan a shelf and get ideas for tonight.')}</Text>
        </View>
        <Ionicons name="arrow-forward" size={18} color={colors.inkDim} />
      </Pressable>
    </Screen>
  );
}

function ToolCard({
  icon,
  title,
  caption,
  onPress,
}: {
  icon: IconName;
  title: string;
  caption: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.tool, pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] }]}>
      <View style={styles.toolIcon}>
        <Ionicons name={icon} size={20} color={colors.accent} />
      </View>
      <Text style={styles.toolTitle}>{title}</Text>
      <Text style={styles.toolCaption}>{caption}</Text>
    </Pressable>
  );
}

function RecentCard({ preview }: { preview: PreviewView }) {
  const meta = statusMeta(preview.status);
  return (
    <Pressable
      onPress={() => router.push(`/preview/${preview.id}`)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.recentCard, pressed && { opacity: 0.85 }]}>
      <Artwork seed={preview.recipe.name} rounded={radius.lg} style={styles.recentArt} />
      <LinearGradient
        colors={['transparent', 'rgba(7,6,5,0.86)']}
        style={[StyleSheet.absoluteFill, { borderRadius: radius.lg }]}
      />
      <View style={styles.recentBadge}>
        <Pill text={meta.label} tone={meta.tone} />
      </View>
      <View style={styles.recentCopy}>
        <Text style={styles.recentTitle} numberOfLines={2}>
          {preview.recipe.name}
        </Text>
        <Text style={styles.recentMeta}>{shortDate(preview.createdAt)}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: space.xl, paddingBottom: space.xxl, gap: space.lg },
  flex: { flex: 1 },
  hero: {
    marginHorizontal: -space.xl,
    marginBottom: space.xs,
    height: 500,
    justifyContent: 'space-between',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    ...shadow.floating,
  },
  brandText: { ...type.kicker, color: colors.ink },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: 'rgba(11,10,9,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(248,243,236,0.18)',
  },
  planPillText: { ...type.tiny, color: colors.ink },
  heroCopy: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.sm },
  heroKicker: { ...type.kicker, color: colors.gold },
  heroTitle: { ...type.display, color: colors.white, maxWidth: 300 },
  heroBody: { ...type.body, color: colors.inkDim, maxWidth: 320 },
  heroCta: { marginTop: space.md },
  toolRow: { flexDirection: 'row', gap: space.md },
  tool: {
    flex: 1,
    backgroundColor: colors.glass,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.lg,
    gap: 4,
    ...shadow.card,
  },
  toolIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    marginBottom: space.sm,
  },
  toolTitle: { ...type.bodyStrong, color: colors.ink },
  toolCaption: { ...type.small, color: colors.faint },
  planCard: { gap: space.lg },
  planTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  cardKicker: { ...type.kicker, color: colors.faint },
  cardTitle: { ...type.heading, color: colors.ink, marginTop: 2 },
  meters: { gap: space.md },
  fine: { ...type.small, color: colors.faint },
  recentScroll: { marginHorizontal: -space.xl },
  recentRow: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl, paddingVertical: 2 },
  recentCard: { width: 168, height: 176, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card },
  recentArt: { width: '100%', height: '100%' },
  recentBadge: { position: 'absolute', top: space.sm, left: space.sm },
  recentCopy: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, gap: 2 },
  recentTitle: { ...type.bodyStrong, color: colors.white },
  recentMeta: { ...type.tiny, color: colors.inkDim, fontWeight: '500' },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  emptyTitle: { ...type.bodyStrong, color: colors.ink },
  emptyBody: { ...type.small, color: colors.muted, marginTop: 2 },
  fridgeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space.lg,
    overflow: 'hidden',
  },
  fridgeIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(169,183,139,0.14)',
  },
  fridgeTitle: { ...type.bodyStrong, color: colors.ink },
  fridgeBody: { ...type.small, color: colors.muted, marginTop: 1 },
});
