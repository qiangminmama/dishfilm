import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { billingApi } from '../api/endpoints';
import { Button, Card, ErrorText, GlassLayer } from './ui';
import { messageFor } from '../lib/errors';
import { t } from '../lib/i18n';
import { colors, glass, gradients, radius, shadow, space, type } from '../lib/theme';

/** Marketing hero shared by the StoreKit paywall and the fallback paywall. */
export function PaywallHero({ pro = false }: { pro?: boolean }) {
  return (
    <View style={styles.hero}>
      <LinearGradient
        colors={[...gradients.emberDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.heroGlow} />
      <View style={styles.heroGlowSoft} />
      <View style={styles.heroTop}>
        <View style={styles.heroIcon}>
          <Ionicons name={pro ? 'checkmark' : 'sparkles'} size={22} color="#1A0E09" />
        </View>
        <View style={styles.heroBadge}>
          <Text style={styles.heroBadgeText}>{pro ? t('Subscription active') : t('DishFilm Pro')}</Text>
        </View>
      </View>
      <Text style={styles.heroTitle}>{pro ? t('You are on Pro.') : t('The full studio, unlocked.')}</Text>
      <Text style={styles.heroBody}>
        {pro
          ? t('Higher monthly limits are live on this account. Thank you for supporting the studio.')
          : t('More films, both languages, no watermark — for less than one takeaway.')}
      </Text>
    </View>
  );
}

/** The four things people actually pay for, in plain language. */
export function PaywallBenefits() {
  const items = [
    { icon: 'videocam' as const, title: t('60 films a month'), body: t('Enough for a new dish every day.') },
    { icon: 'language' as const, title: t('Chinese + English'), body: t('Two full versions of every film.') },
    { icon: 'person' as const, title: t('Chef on camera'), body: t('A real host explains each step.') },
    { icon: 'sparkles' as const, title: t('No watermark'), body: t('Clean, cinema-ready exports.') },
  ];
  return (
    <Card style={styles.benefitCard}>
      {items.map((item, index) => (
        <View key={item.title} style={[styles.benefitRow, index < items.length - 1 && styles.benefitBorder]}>
          <View style={styles.benefitIcon}>
            <Ionicons name={item.icon} size={17} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.benefitTitle}>{item.title}</Text>
            <Text style={styles.benefitBody}>{item.body}</Text>
          </View>
          <Ionicons name="checkmark-circle" size={18} color={colors.good} />
        </View>
      ))}
    </Card>
  );
}

/** One selectable price card. Works with static or App Store supplied prices. */
export function PlanOption({
  title,
  price,
  period,
  note,
  badge,
  selected,
  onPress,
}: {
  title: string;
  price: string;
  period: string;
  note?: string;
  badge?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [styles.plan, selected && styles.planSelected, pressed && { opacity: 0.85 }]}>
      <GlassLayer preset={selected ? glass.regular : glass.thin} sheen={false} />
      {selected ? (
        <LinearGradient
          colors={['rgba(255,122,69,0.2)', 'rgba(255,122,69,0.03)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View pointerEvents="none" style={[styles.planHairline, selected && styles.planHairlineActive]} />
      {badge ? (
        <View style={styles.planBadge}>
          <Text style={styles.planBadgeText}>{badge}</Text>
        </View>
      ) : null}
      <View style={styles.planTop}>
        <View style={styles.flex}>
          <Text style={styles.planTitle}>{title}</Text>
          {note ? <Text style={styles.planNote}>{note}</Text> : null}
        </View>
        <View style={styles.planPriceWrap}>
          <Text style={styles.planPrice}>{price}</Text>
          <Text style={styles.planPeriod}>{period}</Text>
        </View>
        <View style={[styles.radio, selected && styles.radioActive]}>
          {selected ? <View style={styles.radioDot} /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Trust signals: cancellation, privacy, and that the films are real renders. */
export function PaywallTrust() {
  const items = [
    { icon: 'shield-checkmark-outline' as const, text: t('Cancel anytime') },
    { icon: 'lock-closed-outline' as const, text: t('Private by default') },
    { icon: 'film-outline' as const, text: t('Real generated films') },
  ];
  return (
    <View style={styles.trustRow}>
      {items.map((item) => (
        <View key={item.text} style={styles.trust}>
          <Ionicons name={item.icon} size={15} color={colors.muted} />
          <Text style={styles.trustText}>{item.text}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Sideload / no-store fallback. The server only answers this route when
 * BILLING_DEV_GRANT=true, so it is harmless in production builds.
 */
export function DemoUnlock({ onDone, compact = false }: { onDone?: () => void; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlock = async () => {
    setBusy(true);
    setError(null);
    try {
      await billingApi.devGrant(30);
      Alert.alert(t('Pro unlocked'), t('This device now has 30 days of Pro. Enjoy the studio.'));
      onDone?.();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.demo, compact && styles.demoCompact]}>
      <View style={styles.demoTop}>
        <Ionicons name="construct-outline" size={16} color={colors.gold} />
        <Text style={styles.demoTitle}>{t('Sideload build')}</Text>
      </View>
      <Text style={styles.demoBody}>
        {t(
          'This build has no App Store connection. If the server allows demo grants, you can unlock Pro for 30 days to test the full experience.',
        )}
      </Text>
      <ErrorText message={error} />
      <Button
        title={busy ? t('Unlocking…') : t('Unlock Pro for 30 days')}
        variant="secondary"
        icon="sparkles"
        loading={busy}
        onPress={unlock}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: space.xl,
    gap: space.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,160,107,0.35)',
    ...shadow.card,
  },
  heroGlow: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: 'rgba(255,242,226,0.2)',
    right: -80,
    top: -100,
  },
  heroGlowSoft: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.08)',
    left: -60,
    bottom: -90,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(26,14,9,0.18)',
  },
  heroBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: 'rgba(26,14,9,0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(26,14,9,0.28)',
  },
  heroBadgeText: { ...type.tiny, color: '#1A0E09' },
  heroTitle: { ...type.title, color: '#1A0E09', marginTop: space.sm },
  heroBody: { ...type.small, color: 'rgba(26,14,9,0.8)', lineHeight: 20 },

  benefitCard: { gap: 0, paddingVertical: space.xs },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  benefitBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  benefitIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  benefitTitle: { ...type.bodyStrong, color: colors.ink },
  benefitBody: { ...type.small, color: colors.muted, marginTop: 1 },

  plan: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.lg,
    overflow: 'hidden',
  },
  planSelected: { borderColor: 'rgba(255,122,69,0.55)' },
  planHairline: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  planHairlineActive: { backgroundColor: 'rgba(255,180,140,0.55)' },
  planBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginBottom: space.sm,
  },
  planBadgeText: { ...type.tiny, color: '#1A0E09', letterSpacing: 0.8 },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  planTitle: { ...type.subheading, color: colors.ink },
  planNote: { ...type.small, color: colors.muted, marginTop: 1 },
  planPriceWrap: { alignItems: 'flex-end' },
  planPrice: { ...type.heading, color: colors.ink },
  planPeriod: { ...type.tiny, color: colors.faint, fontWeight: '500' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.accent },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.accent },

  trustRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.xs },
  trust: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  trustText: { ...type.tiny, color: colors.muted },

  demo: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(245,199,126,0.3)',
    backgroundColor: 'rgba(245,199,126,0.06)',
    padding: space.lg,
    gap: space.sm,
  },
  demoCompact: { padding: space.md },
  demoTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  demoTitle: { ...type.smallStrong, color: colors.gold },
  demoBody: { ...type.small, color: colors.muted, lineHeight: 19 },
});
