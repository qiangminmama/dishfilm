import { useCallback, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accountApi } from '../api/endpoints';
import type { Me } from '../api/types';
import type { IconName } from '../components/ui';
import { heroImage } from '../lib/art';
import { t } from '../lib/i18n';
import { colors, layout, type } from '../lib/theme';

/** The four-by-three tool grid. Every tile lands on a real screen. */
const TOOLS: { icon: IconName; label: string; onPress: () => void }[] = [
  { icon: 'scan-outline', label: 'Dish recognition', onPress: () => router.push('/analyse') },
  { icon: 'leaf-outline', label: 'Nutrition', onPress: () => router.push('/analyse') },
  { icon: 'film-outline', label: 'Storyboard script', onPress: () => router.push('/library') },
  { icon: 'mic-outline', label: 'AI voice', onPress: () => router.push('/sample') },
  { icon: 'aperture-outline', label: 'Style', onPress: () => router.push('/sample') },
  { icon: 'time-outline', label: 'Recently drafted', onPress: () => router.push('/library') },
  { icon: 'language-outline', label: 'Bilingual', onPress: () => router.push('/settings') },
  { icon: 'bookmark-outline', label: 'My saves', onPress: () => router.push('/library') },
  { icon: 'sparkles', label: 'Enhance quality', onPress: () => router.push('/paywall') },
  { icon: 'water-outline', label: 'Watermark-free', onPress: () => router.push('/paywall') },
  { icon: 'save-outline', label: 'Save draft', onPress: () => router.push('/library') },
  { icon: 'diamond-outline', label: 'Membership', onPress: () => router.push('/paywall') },
];

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width, height: winHeight } = useWindowDimensions();
  const [me, setMe] = useState<Me | null>(null);
  const contentWidth = Math.min(width, layout.phoneWidth);
  const heroHeight = Math.min(680, Math.max(440, Math.round(winHeight * 0.56)));
  const tablet = width >= 700;

  useFocusEffect(
    useCallback(() => {
      accountApi.me().then(setMe).catch(() => setMe(null));
    }, []),
  );

  const pro = me?.plan === 'pro';

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { alignItems: 'center' }]}
        bounces={false}>
        <View style={{ width: contentWidth }}>
        <View style={[styles.hero, { height: heroHeight }]}>
          <Image source={heroImage} style={StyleSheet.absoluteFill} contentFit="cover" />
          <LinearGradient
            colors={[
              'rgba(5,4,3,0.8)',
              'rgba(5,4,3,0.16)',
              'rgba(5,4,3,0.34)',
              'rgba(7,6,5,0.94)',
              colors.panel,
            ]}
            locations={[0, 0.3, 0.6, 0.88, 1]}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />

          <View style={[styles.heroTop, { paddingTop: Math.max(insets.top + 10, 18) }]}>
            <View style={styles.wordmarkRow}>
              <Text style={styles.wordmark}>DishFilm</Text>
              <Ionicons name="sparkles" size={11} color={colors.accent} />
            </View>
            <Pressable
              onPress={() => router.push('/library')}
              accessibilityRole="button"
              accessibilityLabel={t('Library')}
              hitSlop={8}
              style={({ pressed }) => [styles.heart, pressed && styles.pressed]}>
              <Ionicons name="heart-outline" size={18} color={colors.white} />
            </Pressable>
          </View>

          <View style={styles.heroActions}>
            <HeroAction icon="camera-outline" label={t('Photo')} onPress={() => router.push('/analyse')} />
            <HeroAction
              primary
              icon="sparkles"
              label={t('Generate film')}
              onPress={() => router.push('/analyse')}
            />
            <HeroAction icon="snow-outline" label={t('My fridge')} onPress={() => router.push('/fridge')} />
          </View>
        </View>

        <View style={styles.panel}>
          <View style={styles.grid}>
            {TOOLS.map((tool) => (
              <Pressable
                key={tool.label}
                onPress={tool.onPress}
                accessibilityRole="button"
                accessibilityLabel={t(tool.label)}
                style={({ pressed }) => [styles.tool, pressed && styles.pressedSoft]}>
                <View style={styles.toolIcon}>
                  <Ionicons name={tool.icon} size={21} color={colors.inkDim} />
                </View>
                <Text style={styles.toolLabel} numberOfLines={1}>
                  {t(tool.label)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() => router.push(pro ? '/settings' : '/paywall')}
            accessibilityRole="button"
            accessibilityLabel={pro ? t('Manage subscription') : t('Unlock DishFilm Pro')}
            style={({ pressed }) => [styles.pro, pressed && styles.pressedSoft]}>
            <View style={styles.proIcon}>
              <Ionicons name="diamond-outline" size={16} color={colors.gold} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.proTitle}>{pro ? t('DishFilm Pro') : t('Unlock DishFilm Pro')}</Text>
              <Text style={styles.proSub} numberOfLines={1}>
                {pro
                  ? t('Manage subscription')
                  : t('More films, both languages, no watermark — for less than one takeaway.')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.faint} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/sample')}
            accessibilityRole="button"
            accessibilityLabel={t('Watch a sample film')}
            style={({ pressed }) => [
              styles.sample,
              { height: tablet ? 200 : 150 },
              pressed && styles.pressedSoft,
            ]}>
            <Image
              source={require('../../assets/sample-poster.jpg')}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition="top"
            />
            <LinearGradient
              colors={['rgba(7,6,5,0.08)', 'rgba(7,6,5,0.55)', 'rgba(7,6,5,0.9)']}
              locations={[0, 0.55, 1]}
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.sampleCopy}>
              <Text style={styles.sampleKicker}>{t('Sample film')}</Text>
              <Text style={styles.sampleTitle}>{t('Watch a sample film')}</Text>
              <Text style={styles.sampleBody}>
                {t('Chef on camera')} · {t('Both languages')}
              </Text>
            </View>
            <View style={styles.samplePlay}>
              <Ionicons name="play" size={16} color={colors.white} />
            </View>
          </Pressable>
        </View>

        <View style={styles.bottomSpace} />
        </View>
      </ScrollView>
    </View>
  );
}

function HeroAction({
  icon,
  label,
  onPress,
  primary = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      {primary ? (
        <View style={[styles.actionCircle, styles.actionCirclePrimary]}>
          <LinearGradient
            colors={['#FFC495', '#FF8A55', '#EE5F28']}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name={icon} size={26} color="#2A1206" />
        </View>
      ) : (
        <View style={styles.actionCircle}>
          <Ionicons name={icon} size={20} color={colors.white} />
        </View>
      )}
      <Text style={[styles.actionLabel, primary && styles.actionLabelPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.panel },
  scroll: { flexGrow: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.78 },
  pressedSoft: { opacity: 0.62 },

  hero: {
    height: 470,
    minHeight: 400,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 21,
    paddingBottom: 4,
  },
  wordmarkRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  wordmark: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
    color: colors.ink,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 1 },
  },
  heart: {
    width: 35,
    height: 35,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18,14,11,0.32)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
  },

  heroActions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 28,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 34,
  },
  action: { width: 78, alignItems: 'center', gap: 8 },
  actionCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20,16,13,0.34)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  actionCirclePrimary: {
    width: 67,
    height: 67,
    borderRadius: 34,
    borderWidth: 0,
    backgroundColor: 'transparent',
    shadowColor: '#EE5F28',
    shadowOpacity: 0.46,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  actionLabel: { fontSize: 10.5, color: 'rgba(255,255,255,0.88)', letterSpacing: 0.2 },
  actionLabelPrimary: { fontSize: 11, fontWeight: '700', color: colors.white },

  panel: {
    marginTop: -24,
    backgroundColor: colors.panel,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingHorizontal: 12,
    paddingBottom: 4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 },
  tool: { width: '25%', alignItems: 'center', gap: 7 },
  toolIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.035)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  toolLabel: { fontSize: 10, color: '#9C9287', letterSpacing: 0.1 },

  pro: {
    marginTop: 18,
    minHeight: 49,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.22)',
    backgroundColor: 'rgba(255,122,69,0.075)',
  },
  proIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245,199,126,0.12)',
  },
  proTitle: { ...type.smallStrong, color: colors.ink },
  proSub: { ...type.tiny, color: colors.faint, fontWeight: '400', marginTop: 1 },

  sample: {
    marginTop: 16,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  sampleCopy: { position: 'absolute', left: 14, right: 64, bottom: 14, gap: 2 },
  sampleKicker: { ...type.kicker, color: colors.gold, fontSize: 9 },
  sampleTitle: { ...type.heading, color: colors.white },
  sampleBody: { ...type.tiny, color: colors.inkDim, fontWeight: '500' },
  samplePlay: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,6,5,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.3)',
    paddingLeft: 2,
  },

  bottomSpace: { height: 112 },
});
