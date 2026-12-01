import { useEffect, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients, radius, space, type } from '../lib/theme';
import { t } from '../lib/i18n';
import { ProgressBar } from './ui';

/**
 * Full-screen progress takeover used while a photo is uploaded, analysed or a
 * video is queued. The step list keeps the wait legible instead of showing a
 * bare spinner.
 */
export function ProcessingOverlay({
  visible,
  title,
  steps,
  progress,
}: {
  visible: boolean;
  title: string;
  steps: string[];
  progress?: number;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent>
      {visible ? <ProgressCard title={title} steps={steps} progress={progress} /> : <View />}
    </Modal>
  );
}

function ProgressCard({ title, steps, progress }: { title: string; steps: string[]; progress?: number }) {
  const [step, setStep] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    const timer = setInterval(() => {
      setStep((current) => (current + 1 < steps.length ? current + 1 : current));
    }, 2400);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      clearInterval(timer);
      loop.stop();
    };
  }, [steps.length, pulse]);

  const pct = progress ?? Math.round(((step + 1) / Math.max(1, steps.length)) * 92);

  return (
    <View style={styles.root}>
      <View style={styles.card}>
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

        <Text style={styles.hint}>
          {progress == null
            ? t('This usually takes a few seconds.')
            : t('Rendering keeps going in the background.')}
        </Text>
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
    padding: space.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.glassStrong,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.xl,
    alignItems: 'center',
    gap: space.md,
  },
  orbWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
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
  title: { ...type.heading, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  step: { ...type.small, color: colors.accent, textAlign: 'center', minHeight: 20 },
  progressWrap: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.sm },
  pct: { ...type.smallStrong, color: colors.ink, minWidth: 38, textAlign: 'right' },
  hint: { ...type.tiny, color: colors.faint, textAlign: 'center' },
});
