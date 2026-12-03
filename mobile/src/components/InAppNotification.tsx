import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, type } from '../lib/theme';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  onPress: () => void;
  onClose: () => void;
  autoHideMs?: number;
};

/**
 * In-app notification banner, styled like an iOS notification. This is not an APNs push:
 * it appears while the app is open and the preview screen is polling.
 */
export function InAppNotification({
  visible,
  title,
  body,
  onPress,
  onClose,
  autoHideMs = 6500,
}: Props) {
  const insets = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 260 : 180,
      useNativeDriver: true,
    }).start();

    if (!visible) return;
    const timer = setTimeout(onClose, autoHideMs);
    return () => clearTimeout(timer);
  }, [visible, autoHideMs, onClose, progress]);

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.wrap,
        {
          top: insets.top + 8,
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-90, 0],
              }),
            },
          ],
        },
      ]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${body}`}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }]}>
        <View style={styles.icon}>
          <Ionicons name="film" size={20} color={colors.accent} />
        </View>
        <View style={styles.content}>
          <View style={styles.metaRow}>
            <Text style={styles.app}>DISHFILM</Text>
            <Text style={styles.now}>now</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {body}
          </Text>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
          <Ionicons name="close" size={16} color={colors.faint} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 1000,
    elevation: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderRadius: radius.card,
    backgroundColor: 'rgba(32,27,23,0.97)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    marginTop: 1,
  },
  content: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  app: { ...type.tiny, color: colors.faint, letterSpacing: 1.1, fontWeight: '700' },
  now: { ...type.tiny, color: colors.faint, fontWeight: '500' },
  title: { ...type.bodyStrong, color: colors.ink, fontSize: 15 },
  body: { ...type.small, color: colors.muted, lineHeight: 19 },
  close: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    marginRight: -4,
  },
});
