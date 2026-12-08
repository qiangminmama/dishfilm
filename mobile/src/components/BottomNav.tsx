import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, space, type } from '../lib/theme';
import { t } from '../lib/i18n';

/** The three primary destinations, matching the web prototype. */
const TABS = [
  { href: '/', label: 'Create', icon: 'camera', outline: 'camera-outline' },
  { href: '/library', label: 'Library', icon: 'albums', outline: 'albums-outline' },
  { href: '/settings', label: 'Profile', icon: 'person', outline: 'person-outline' },
] as const;

/** Screens that show the bottom tab bar. Detail flows keep the full height. */
export const TAB_ROUTES = ['/', '/index', '/library', '/settings'];

/**
 * Wink-style flat tab bar. It sits on the bottom edge as an opaque strip with a
 * hairline seam, three even destinations and a short ember underline under the
 * active one — no floating capsule, so the page reads edge-to-edge.
 */
export function BottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.host, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.bar}>
        {TABS.map((tab) => {
          const active =
            tab.href === '/' ? pathname === '/' || pathname === '/index' : pathname.startsWith(tab.href);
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
              <Ionicons
                name={active ? tab.icon : tab.outline}
                size={21}
                color={active ? colors.ink : colors.faint}
              />
              <Text style={[styles.label, active && styles.labelActive]}>{t(tab.label)}</Text>
              <View style={[styles.underline, active && styles.underlineActive]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    backgroundColor: colors.panel,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  bar: {
    width: '100%',
    maxWidth: layout.phoneWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: space.lg,
    paddingTop: 7,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingTop: 1,
    paddingBottom: 2,
  },
  pressed: { opacity: 0.55 },
  label: { ...type.tiny, fontSize: 10, fontWeight: '600', letterSpacing: 0.2, color: colors.faint },
  labelActive: { color: colors.ink },
  underline: { marginTop: 2, width: 15, height: 2, borderRadius: 2, backgroundColor: 'transparent' },
  underlineActive: { backgroundColor: colors.accent },
});
