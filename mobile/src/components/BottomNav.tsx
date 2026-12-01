import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '../lib/theme';

/** The three primary destinations, matching the web prototype. */
const TABS = [
  { href: '/', label: 'Create', icon: 'camera', outline: 'camera-outline' },
  { href: '/library', label: 'Library', icon: 'bookmark', outline: 'bookmark-outline' },
  { href: '/settings', label: 'Profile', icon: 'person', outline: 'person-outline' },
] as const;

/** Screens that show the bottom tab bar. Detail flows keep the full height. */
export const TAB_ROUTES = ['/', '/index', '/library', '/settings'];

export function BottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
      {TABS.map((tab) => {
        const active = tab.href === '/' ? pathname === '/' || pathname === '/index' : pathname.startsWith(tab.href);
        return (
          <Pressable
            key={tab.href}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={() => {
              if (!active) router.navigate(tab.href);
            }}
            style={({ pressed }) => [styles.tab, pressed && !active && styles.pressed]}>
            <Ionicons
              name={active ? tab.icon : tab.outline}
              size={24}
              color={active ? colors.accent : colors.muted}
            />
            <Text style={[styles.label, active && styles.labelActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.card,
    paddingTop: space.sm,
    paddingHorizontal: space.sm,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 2 },
  pressed: { opacity: 0.6 },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted },
  labelActive: { color: colors.accent },
});
