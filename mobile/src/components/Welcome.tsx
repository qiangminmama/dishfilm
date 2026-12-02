import { useEffect, useState } from 'react';
import { Animated, Dimensions, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { heroImage } from '../lib/art';
import { t } from '../lib/i18n';
import { colors, glass, radius, space, type } from '../lib/theme';
import { Button, GlassLayer, type IconName } from './ui';

const { height } = Dimensions.get('window');

const SLIDES: { icon: IconName; kicker: string; title: string; body: string }[] = [
  {
    icon: 'camera',
    kicker: 'Photo to video',
    title: 'Snap any dish.',
    body: 'One photo is all it takes. DishFilm identifies the dish, the ingredients and the cooking steps.',
  },
  {
    icon: 'sparkles',
    kicker: 'AI recipe writer',
    title: 'We write the recipe.',
    body: 'Nutrition, servings and methods — ready to review and edit before anything is rendered.',
  },
  {
    icon: 'videocam',
    kicker: 'Studio in your pocket',
    title: 'Get a video in minutes.',
    body: 'Choose a kitchen, a host and a voice. We storyboard and render a short video preview.',
  },
];

export function Welcome({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));
  const slide = SLIDES[page];
  const last = page === SLIDES.length - 1;

  useEffect(() => {
    fade.setValue(0.2);
    Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [page, fade]);

  return (
    <View style={styles.root}>
      <Image source={heroImage} style={styles.backdrop} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(11,10,9,0.55)', 'rgba(11,10,9,0.92)', colors.bg]}
        locations={[0, 0.42, 0.72]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.topRow}>
          <View style={styles.brand}>
            <View style={styles.brandDot} />
            <Text style={styles.brandText}>DISHFILM</Text>
          </View>
          {!last ? (
            <Pressable onPress={onDone} hitSlop={12} accessibilityRole="button">
              <Text style={styles.skip}>{t('Skip')}</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.spacer} />

        <Animated.View style={[styles.copy, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
          <GlassLayer preset={glass.regular} />
          <View pointerEvents="none" style={styles.copyHairline} />
          <View style={styles.iconBadge}>
            <Ionicons name={slide.icon} size={22} color={colors.accent} />
          </View>
          <Text style={styles.kicker}>{t(slide.kicker)}</Text>
          <Text style={styles.title}>{t(slide.title)}</Text>
          <Text style={styles.body}>{t(slide.body)}</Text>
        </Animated.View>

        <View style={styles.dots}>
          {SLIDES.map((item, index) => (
            <Pressable
              key={item.kicker}
              onPress={() => setPage(index)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('Slide {n}', { n: index + 1 })}
              style={[styles.dot, index === page && styles.dotActive]}
            />
          ))}
        </View>

        <Button
          title={last ? t('Get started') : t('Continue')}
          size="lg"
          icon={last ? 'arrow-forward' : undefined}
          onPress={() => {
            if (last) onDone();
            else setPage((current) => current + 1);
          }}
        />
        <Text style={styles.fine}>{t('Free to start · 3 video previews every month')}</Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: Math.min(height * 0.62, 620) },
  safe: { flex: 1, paddingHorizontal: space.xl, paddingBottom: space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.md },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandDot: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.6,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  brandText: { ...type.kicker, color: colors.ink },
  skip: { ...type.smallStrong, color: colors.inkDim },
  spacer: { flex: 1 },
  copy: {
    gap: space.sm,
    marginBottom: space.xl,
    padding: space.xl,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    overflow: 'hidden',
  },
  copyHairline: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.4)',
    marginBottom: space.sm,
  },
  kicker: { ...type.kicker, color: colors.accent },
  title: { ...type.display, color: colors.ink },
  body: { ...type.body, color: colors.inkDim, maxWidth: 330 },
  dots: { flexDirection: 'row', gap: 7, marginBottom: space.lg },
  dot: { width: 7, height: 7, borderRadius: radius.pill, backgroundColor: colors.lineStrong },
  dotActive: { width: 26, backgroundColor: colors.accent },
  fine: { ...type.tiny, color: colors.faint, textAlign: 'center', marginTop: space.sm },
});
