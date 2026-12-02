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
  GlassLayer,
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
import { colors, glass, radius, shadow, space, type } from '../lib/theme';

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
  const pro = me?.plan === 'pro';

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.header}>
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
          <GlassLayer preset={glass.ultraThin} sheen={false} />
          <Ionicons
            name={pro ? 'sparkles' : 'person-outline'}
            size={12}
            color={pro ? colors.gold : colors.inkDim}
          />
          <Text style={styles.planPillText}>{pro ? t('Pro') : t('Free plan')}</Text>
        </Pressable>
      </View>

      <View style={styles.heroShadow}>
        <View style={styles.hero}>
          <Image source={heroImage} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={['rgba(7,6,5,0.18)', 'rgba(7,6,5,0.34)', 'rgba(7,6,5,0.86)', colors.bg]}
            locations={[0, 0.38, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroChips}>
            <View style={styles.heroChip}>
              <Ionicons name="film-outline" size={12} color={colors.gold} />
              <Text style={styles.heroChipText}>{t('5-minute AI film')}</Text>
            </View>
            <View style={styles.heroChip}>
              <Ionicons name="person-outline" size={12} color={colors.inkDim} />
              <Text style={styles.heroChipText}>{t('Chef on camera')}</Text>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>{t('Photo · recipe · film')}</Text>
            <Text style={styles.heroTitle}>{t('Your dish, directed like cinema.')}</Text>
            <Text style={styles.heroBody}>
              {t('One photo. A real chef, a written recipe and a five-minute cooking film in Chinese or English.')}
            </Text>
            <Button
              title={t('Start with a photo')}
              size="lg"
              icon="camera"
              onPress={() => router.push('/analyse')}
              style={styles.heroCta}
            />
            <Button
              title={t('Watch a sample film')}
              variant="secondary"
              icon="play"
              onPress={() => router.push('/sample')}
            />
          </View>
        </View>
      </View>

      <View style={styles.trustRow}>
        <Trust icon="person" label={t('Real chef')} sub={t('Not a slideshow')} />
        <View style={styles.trustDivider} />
        <Trust icon="language" label={t('中文 + English')} sub={t('Two full versions')} />
        <View style={styles.trustDivider} />
        <Trust icon="time" label={t('5 minutes')} sub={t('Step by step')} />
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

      <View style={styles.proShadow}>
        <View style={styles.proCard}>
        <LinearGradient
          colors={['rgba(255,122,69,0.24)', 'rgba(245,199,126,0.07)', 'rgba(20,16,13,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <GlassLayer preset={glass.regular} sheen={false} />
        <View pointerEvents="none" style={styles.proHairline} />

        <View style={styles.proTop}>
          <View style={styles.flex}>
            <Text style={styles.cardKicker}>{t('This month')}</Text>
            <Text style={styles.cardTitle}>{pro ? t('DishFilm Pro') : t('Free plan')}</Text>
          </View>
          <Pill
            text={pro ? t('Pro') : t('Free')}
            tone={pro ? 'good' : 'neutral'}
            icon={pro ? 'sparkles' : undefined}
          />
        </View>

        {me ? (
          <View style={styles.meters}>
            <UsageMeter
              icon="videocam-outline"
              label={t('Video previews')}
              used={me.previews.used}
              limit={me.previews.limit}
            />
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

        {pro ? (
          <Button
            title={t('Manage subscription')}
            variant="secondary"
            icon="settings-outline"
            size="sm"
            onPress={() => router.push('/settings')}
          />
        ) : (
          <>
            <View style={styles.proBenefits}>
              <Benefit text={t('60 films a month')} />
              <Benefit text={t('Both languages')} />
              <Benefit text={t('No watermark')} />
            </View>
            <Button
              title={t('Unlock DishFilm Pro')}
              icon="sparkles"
              onPress={() => router.push('/paywall')}
            />
          </>
        )}
        {BILLING_SUPPORTED ? null : (
          <Text style={styles.fine}>{t('Pro subscriptions are available in the iOS app.')}</Text>
        )}
        </View>
      </View>

      <SectionHeader
        title={t('Recent films')}
        caption={recent.length > 0 ? t('Pick up where you left off') : undefined}
        action={t('Library')}
        onAction={() => router.push('/library')}
      />

      {previews === null ? (
        <View style={styles.recentRow}>
          <Skeleton height={176} width={168} radiusValue={radius.lg} />
          <Skeleton height={176} width={168} radiusValue={radius.lg} />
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
        <GlassLayer preset={glass.thin} sheen={false} />
        <LinearGradient
          colors={['rgba(180,192,150,0.16)', 'rgba(20,16,13,0)']}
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

      <Text style={styles.footer}>
        {t('Films are generated, not stock footage. Sample shown for reference.')}
      </Text>
    </Screen>
  );
}

function Trust({ icon, label, sub }: { icon: IconName; label: string; sub: string }) {
  return (
    <View style={styles.trust}>
      <Ionicons name={icon} size={16} color={colors.accent} />
      <Text style={styles.trustLabel}>{label}</Text>
      <Text style={styles.trustSub}>{sub}</Text>
    </View>
  );
}

function Benefit({ text }: { text: string }) {
  return (
    <View style={styles.benefit}>
      <Ionicons name="checkmark-circle" size={15} color={colors.good} />
      <Text style={styles.benefitText}>{text}</Text>
    </View>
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
    <View style={styles.toolShadow}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [styles.tool, pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] }]}>
        <GlassLayer preset={glass.thin} sheen={false} />
        <View pointerEvents="none" style={styles.toolHairline} />
        <View style={styles.toolIcon}>
          <Ionicons name={icon} size={20} color={colors.accent} />
        </View>
        <Text style={styles.toolTitle}>{title}</Text>
        <Text style={styles.toolCaption}>{caption}</Text>
      </Pressable>
    </View>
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
        colors={['transparent', 'rgba(7,6,5,0.88)']}
        style={[StyleSheet.absoluteFill, { borderRadius: radius.lg }]}
      />
      <View style={styles.recentBadge}>
        <Pill text={meta.label} tone={meta.tone} />
      </View>
      <View style={styles.recentPlay}>
        <Ionicons name="play" size={14} color={colors.white} />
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
  content: { paddingTop: space.sm, paddingHorizontal: space.xl, paddingBottom: 140, gap: space.lg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    ...shadow.glow,
  },
  brandText: { ...type.kicker, color: colors.ink },
  planPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
  },
  planPillText: { ...type.tiny, color: colors.ink },

  heroShadow: {
    borderRadius: radius.xxl,
    ...shadow.card,
  },
  hero: {
    height: 470,
    borderRadius: radius.xxl,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
  },
  heroChips: {
    position: 'absolute',
    top: space.lg,
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    gap: space.sm,
    flexWrap: 'wrap',
  },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(7,6,5,0.42)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroChipText: { ...type.tiny, color: colors.ink },
  heroCopy: { padding: space.xl, gap: space.sm },
  heroKicker: { ...type.kicker, color: colors.gold },
  heroTitle: { ...type.display, color: colors.white, maxWidth: 320 },
  heroBody: { ...type.body, color: colors.inkDim, maxWidth: 340, marginBottom: space.xs },
  heroCta: { marginTop: space.sm },

  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLineSoft,
    backgroundColor: 'rgba(255,255,255,0.035)',
    paddingVertical: space.md,
  },
  trust: { flex: 1, alignItems: 'center', gap: 2 },
  trustLabel: { ...type.smallStrong, color: colors.ink },
  trustSub: { ...type.tiny, color: colors.faint },
  trustDivider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.line },

  toolRow: { flexDirection: 'row', gap: space.md },
  toolShadow: { flex: 1, borderRadius: radius.lg, ...shadow.card },
  tool: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.lg,
    gap: 4,
    overflow: 'hidden',
  },
  toolHairline: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.16)',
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

  proShadow: { borderRadius: radius.xl, ...shadow.card },
  proCard: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.32)',
    padding: space.lg,
    gap: space.md,
    overflow: 'hidden',
  },
  proHairline: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,200,160,0.45)',
  },
  proTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  cardKicker: { ...type.kicker, color: colors.faint },
  cardTitle: { ...type.heading, color: colors.ink, marginTop: 2 },
  meters: { gap: space.md },
  proBenefits: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  benefitText: { ...type.small, color: colors.inkDim },
  fine: { ...type.small, color: colors.faint },

  recentScroll: { marginHorizontal: -space.xl },
  recentRow: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl, paddingVertical: 2 },
  recentCard: {
    width: 168,
    height: 184,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  recentArt: { width: '100%', height: '100%' },
  recentBadge: { position: 'absolute', top: space.sm, left: space.sm },
  recentPlay: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,6,5,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingLeft: 2,
  },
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
    borderColor: colors.glassLine,
    padding: space.lg,
    overflow: 'hidden',
  },
  fridgeIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(180,192,150,0.14)',
  },
  fridgeTitle: { ...type.bodyStrong, color: colors.ink },
  fridgeBody: { ...type.small, color: colors.muted, marginTop: 1 },
  footer: { ...type.tiny, color: colors.faint, textAlign: 'center', marginTop: space.sm },
});
