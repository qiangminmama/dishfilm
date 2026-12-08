import { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius, space, type } from '../lib/theme';
import { t } from '../lib/i18n';
import { useResponsive } from '../lib/responsive';
import { ProgressBar } from './ui';

/**
 * Full-screen progress takeover used while a photo is uploaded and analysed.
 *
 * The old version stopped at 92% after the fourth step and had no way out, so
 * a slow vision call looked like a frozen modal. This version keeps moving,
 * explains long waits, and lets the user put the work in the background.
 */
export function ProcessingOverlay({
  visible,
  title,
  steps,
  progress,
  onDismiss,
}: {
  visible: boolean;
  title: string;
  steps: string[];
  /** Real progress when known. Omit for a time-based estimate. */
  progress?: number;
  /** Hides the overlay while the request keeps running. */
  onDismiss?: () => void;
}) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
      presentationStyle="overFullScreen">
      {visible ? <ProgressCard title={title} steps={steps} progress={progress} onDismiss={onDismiss} /> : <View />}
    </Modal>
  );
}

function ProgressCard({
  title,
  steps,
  progress,
  onDismiss,
}: {
  title: string;
  steps: string[];
  progress?: number;
  onDismiss?: () => void;
}) {
  const { width, isTablet } = useResponsive();
  const [elapsed, setElapsed] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0.35));
  const [shimmer] = useState(() => new Animated.Value(0.2));

  useEffect(() => {
    const timer = setInterval(() => setElapsed((value) => value + 0.5), 500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0.35, duration: 1100, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(shimmer, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(shimmer, { toValue: 0.2, duration: 1500, useNativeDriver: true }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, shimmer]);

  const step = Math.min(steps.length - 1, Math.floor(elapsed / 3.2));
  const estimated = Math.min(96, Math.round(6 + (elapsed / 75) * 90));
  const pct = progress == null ? estimated : Math.max(0, Math.min(100, progress));
  const cardWidth = Math.min(width - 40, isTablet ? 440 : 420);
  const hint = useMemo(() => {
    if (elapsed >= 55) return t('Still reading — complex photos can take up to 90 seconds.');
    if (elapsed >= 18) return t('Larger photos take a little longer. You can keep waiting or continue in the background.');
    return t('This usually takes a few seconds.');
  }, [elapsed]);

  return (
    <View style={styles.root}>
      <View style={[styles.card, { width: cardWidth }]}>
        <Animated.View style={[styles.cardGlow, { opacity: shimmer }]} pointerEvents="none" />

        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('Continue in background')}
            style={({ pressed }) => [styles.close, pressed && styles.closePressed]}>
            <Ionicons name="close" size={20} color={colors.muted} />
          </Pressable>
        ) : null}

        <View style={styles.orbWrap}>
          <Animated.View style={[styles.orbGlow, { opacity: pulse }]} />
          <LinearGradient
            colors={[...gradients.ember]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.orb}>
            <Ionicons name="sparkles" size={30} color="#1A0E09" />
          </LinearGradient>
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.step}>{steps[step]}</Text>

        <View style={styles.progressWrap}>
          <ProgressBar value={pct} height={8} />
          <Text style={styles.pct}>{pct}%</Text>
        </View>

        <Text style={styles.hint}>{hint}</Text>

        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            style={({ pressed }) => [styles.backgroundButton, pressed && styles.backgroundPressed]}>
            <Ionicons name="arrow-down-circle-outline" size={17} color={colors.ink} />
            <Text style={styles.backgroundText}>{t('Continue in background')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  card: {
    backgroundColor: colors.glassStrong,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
    overflow: 'hidden',
  },
  cardGlow: {
    position: 'absolute',
    top: -80,
    left: -40,
    right: -40,
    height: 180,
    backgroundColor: colors.accentSoft,
    borderRadius: 100,
  },
  close: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    zIndex: 2,
  },
  closePressed: { opacity: 0.65 },
  orbWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  orbGlow: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
  },
  orb: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...type.heading, color: colors.ink, textAlign: 'center' },
  step: { ...type.small, color: colors.accent, textAlign: 'center', minHeight: 20 },
  progressWrap: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  pct: { ...type.smallStrong, color: colors.ink, minWidth: 44, textAlign: 'right' },
  hint: { ...type.tiny, color: colors.faint, textAlign: 'center', lineHeight: 18 },
  backgroundButton: {
    marginTop: space.sm,
    minHeight: 42,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    backgroundColor: 'rgba(255,255,255,0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  backgroundPressed: { opacity: 0.7 },
  backgroundText: { ...type.smallStrong, color: colors.ink },
});
