import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass, radius, shadow, space, type } from '../lib/theme';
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
 * A floating glass capsule, not a full-width bar. It hovers over the content
 * the way a native iOS tab bar does, with a real system material, a hairline
 * light edge and a soft drop shadow so it clearly floats above the page.
 */
export function BottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={[styles.host, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.capsuleShadow}>
        <View style={styles.capsule}>
          <BlurView
            tint={glass.chrome.tint}
            intensity={glass.chrome.intensity}
            blurMethod="dimezisBlurViewSdk31Plus"
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0.02)', 'rgba(0,0,0,0.14)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.hairline} />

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
                {active ? (
                  <>
                    <View pointerEvents="none" style={styles.activeFill} />
                    <View pointerEvents="none" style={styles.activeTopLine} />
                  </>
                ) : null}
                <View style={styles.iconRow}>
                  <Ionicons
                    name={active ? tab.icon : tab.outline}
                    size={20}
                    color={active ? colors.accent : colors.muted}
                  />
                  {active ? <View style={styles.dot} /> : null}
                </View>
                <Text style={[styles.label, active && styles.labelActive]}>{t(tab.label)}</Text>
              </Pressable>
            );
          })}
        </View>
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
    alignItems: 'center',
    paddingHorizontal: space.xl,
  },
  capsuleShadow: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radius.pill,
    ...shadow.floating,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'stretch',
    width: '100%',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    backgroundColor: 'rgba(24,29,49,0.32)',
    padding: 6,
    gap: 4,
    overflow: 'hidden',
  },
  hairline: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 7,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.6 },
  activeFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,122,69,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.34)',
  },
  activeTopLine: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,180,140,0.5)',
  },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.accent },
  label: { ...type.tiny, color: colors.muted, fontWeight: '600' },
  labelActive: { color: colors.accent },
});
