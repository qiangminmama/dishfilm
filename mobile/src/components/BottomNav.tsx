import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius, space, type } from '../lib/theme';
import { t } from '../lib/i18n';

/** The three primary destinations, matching the web prototype. */
const TABS = [
  { href: '/', label: 'Create', icon: 'camera', outline: 'camera-outline' },
  { href: '/library', label: 'Library', icon: 'albums', outline: 'albums-outline' },
  { href: '/settings', label: 'Profile', icon: 'person', outline: 'person-outline' },
] as const;

/** Screens that show the bottom tab bar. Detail flows keep the full height. */
export const TAB_ROUTES = ['/', '/index', '/library', '/settings'];

export function BottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <BlurView tint="dark" intensity={62} style={styles.outer}>
      <View style={styles.wash} />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
        {TABS.map((tab) => {
        const active = tab.href === '/' ? pathname === '/' || pathname === '/index' : pathname.startsWith(tab.href);
        return (
          <Pressable
            key={tab.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(tab.label)}
            onPress={() => {
              if (!active) router.navigate(tab.href);
            }}
            style={({ pressed }) => [styles.tab, pressed && !active && styles.pressed]}>
            <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
              <Ionicons name={active ? tab.icon : tab.outline} size={21} color={active ? colors.accent : colors.muted} />
            </View>
            <Text style={[styles.label, active && styles.labelActive]}>{t(tab.label)}</Text>
          </Pressable>
        );
      })}
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.glassLine,
    backgroundColor: 'rgba(11,10,9,0.35)',
    overflow: 'hidden',
  },
  wash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16,14,12,0.46)',
  },
  bar: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingTop: space.sm,
    paddingHorizontal: space.md,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2 },
  pressed: { opacity: 0.6 },
  iconWrap: {
    minWidth: 44,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.accentSoft },
  label: { ...type.tiny, color: colors.faint, fontWeight: '600' },
  labelActive: { color: colors.accent },
});
