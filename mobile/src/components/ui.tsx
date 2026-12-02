import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { coverFor } from '../lib/art';
import { t } from '../lib/i18n';
import { colors, gradients, layout, radius, shadow, space, type } from '../lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/* ------------------------------------------------------------------ screen */

export function Screen({
  children,
  header,
  scroll = false,
  style,
  contentContainerStyle,
  refreshControl,
  footer,
}: {
  children: ReactNode;
  header?: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: ReactElement<RefreshControlProps>;
  footer?: ReactNode;
}) {
  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={['#14100D', '#0B0A09', '#080706']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View pointerEvents="none" style={styles.ambientTop} />
      <View pointerEvents="none" style={styles.ambientBottom} />
      <SafeAreaView edges={['top']} style={[styles.flex, style]}>
        {header}
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.body, contentContainerStyle]}>{children}</View>
        )}
        {footer ? (
          <SafeAreaView edges={['bottom']} style={styles.footer}>
            <BlurView tint="dark" intensity={55} style={StyleSheet.absoluteFill} />
            <View style={styles.footerWash} />
            <View style={styles.footerInner}>{footer}</View>
          </SafeAreaView>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

export function TopBar({
  title,
  subtitle,
  back = false,
  right,
  onBack,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  onBack?: () => void;
}) {
  return (
    <BlurView tint="dark" intensity={48} style={styles.topBarBlur}>
      <View style={styles.topBarWash} />
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          {back ? (
            <Pressable
              onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('Go back')}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <Ionicons name="chevron-back" size={22} color={colors.ink} />
            </Pressable>
          ) : null}
          <View style={styles.flex}>
            {title ? <Text style={styles.topBarTitle}>{title}</Text> : null}
            {subtitle ? (
              <Text style={styles.topBarSubtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {right ? <View style={styles.topBarRight}>{right}</View> : null}
      </View>
    </BlurView>
  );
}

/* ------------------------------------------------------------------ button */

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  const height = size === 'lg' ? 56 : size === 'sm' ? 40 : 48;
  const fontSize = size === 'lg' ? 17 : size === 'sm' ? 14 : 15;
  const content = (
    <>
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' || variant === 'ghost' ? colors.ink : '#1A0E09'} />
      ) : (
        <>
          {icon ? (
            <Ionicons
              name={icon}
              size={size === 'lg' ? 21 : 18}
              color={variant === 'secondary' || variant === 'ghost' ? colors.ink : '#1A0E09'}
            />
          ) : null}
          <Text
            style={[
              styles.buttonText,
              { fontSize },
              variant === 'secondary' || variant === 'ghost' ? styles.buttonTextDark : styles.buttonTextLight,
            ]}>
            {title}
          </Text>
        </>
      )}
    </>
  );

  if (variant === 'primary' || variant === 'success') {
    return (
      <Pressable
        onPress={onPress}
        disabled={off}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.buttonBase,
          { height, opacity: off ? 0.45 : pressed ? 0.9 : 1 },
          style,
        ]}>
        <LinearGradient
          colors={variant === 'success' ? gradients.mint : gradients.ember}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radius.md }]}
        />
        <View style={styles.buttonRow}>{content}</View>
      </Pressable>
    );
  }

  const bg =
    variant === 'danger' ? 'rgba(255,111,97,0.14)' : variant === 'secondary' ? colors.cardHigh : 'transparent';
  const border = variant === 'danger' ? 'rgba(255,111,97,0.4)' : variant === 'secondary' ? colors.line : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.buttonBase,
        styles.buttonRow,
        {
          height,
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === 'ghost' ? 0 : 1,
          opacity: off ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}>
      {variant === 'danger' ? (
        <>
          {icon ? <Ionicons name={icon} size={18} color={colors.bad} /> : null}
          <Text style={[styles.buttonText, { fontSize, color: colors.bad }]}>{title}</Text>
        </>
      ) : (
        content
      )}
    </Pressable>
  );
}

export function IconButton({
  name,
  onPress,
  tone = 'surface',
  size = 40,
  label,
}: {
  name: IconName;
  onPress: () => void;
  tone?: 'surface' | 'accent' | 'ghost';
  size?: number;
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconButton,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor:
            tone === 'accent' ? colors.accent : tone === 'surface' ? colors.cardHigh : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      <Ionicons name={name} size={size * 0.45} color={tone === 'accent' ? '#1A0E09' : colors.ink} />
    </Pressable>
  );
}

/* -------------------------------------------------------------------- card */

export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'raised' | 'outline';
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'raised' && styles.cardRaised,
        tone === 'outline' && styles.cardOutline,
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
  caption,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  caption?: string;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.flex}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {caption ? <Text style={styles.sectionCaption}>{caption}</Text> : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/* -------------------------------------------------------------------- pill */

export function Pill({
  text,
  tone = 'neutral',
  icon,
}: {
  text: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'accent';
  icon?: IconName;
}) {
  const tint =
    tone === 'good'
      ? colors.good
      : tone === 'warn'
        ? colors.warn
        : tone === 'bad'
          ? colors.bad
          : tone === 'accent'
            ? colors.accent
            : colors.muted;
  return (
    <View style={[styles.pill, { backgroundColor: `${tint}1F`, borderColor: `${tint}44` }]}>
      {icon ? <Ionicons name={icon} size={11} color={tint} /> : null}
      <Text style={[styles.pillText, { color: tint }]}>{text}</Text>
    </View>
  );
}

export function Chip({
  label,
  active = false,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.75 },
      ]}>
      {icon ? <Ionicons name={icon} size={14} color={active ? colors.accent : colors.muted} /> : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------- stats */

export function Stat({ value, label, unit }: { value: string | number; label: string; unit?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>
        {value}
        {unit ? <Text style={styles.statUnit}> {unit}</Text> : null}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function ProgressBar({
  value,
  tone = 'accent',
  height = 8,
}: {
  value: number;
  tone?: 'accent' | 'good' | 'warn' | 'bad';
  height?: number;
}) {
  const tint = tone === 'good' ? colors.good : tone === 'warn' ? colors.warn : tone === 'bad' ? colors.bad : colors.accent;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }]}>
      <LinearGradient
        colors={tone === 'accent' ? gradients.ember : [`${tint}CC`, tint]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{ width: `${pct}%`, height, borderRadius: height / 2 }}
      />
    </View>
  );
}

export function UsageMeter({
  icon,
  label,
  used,
  limit,
}: {
  icon: IconName;
  label: string;
  used: number;
  limit: number;
}) {
  const ratio = limit > 0 ? used / limit : 0;
  return (
    <View style={styles.usage}>
      <View style={styles.usageTop}>
        <View style={styles.usageLabelRow}>
          <Ionicons name={icon} size={14} color={colors.muted} />
          <Text style={styles.usageLabel}>{label}</Text>
        </View>
        <Text style={styles.usageValue}>
          {used}
          <Text style={styles.usageLimit}> / {limit}</Text>
        </Text>
      </View>
      <ProgressBar value={ratio * 100} tone={ratio >= 1 ? 'bad' : ratio > 0.8 ? 'warn' : 'accent'} height={6} />
    </View>
  );
}

/* -------------------------------------------------------------------- rows */

export function ListRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  destructive = false,
  last = false,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  last?: boolean;
}) {
  const tint = destructive ? colors.bad : colors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.listRow, !last && styles.listRowBorder, pressed && { opacity: 0.65 }]}>
      <View style={[styles.listIcon, destructive && { backgroundColor: 'rgba(255,111,97,0.12)' }]}>
        <Ionicons name={icon} size={18} color={destructive ? colors.bad : colors.accent} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.listTitle, { color: tint }]}>{title}</Text>
        {subtitle ? <Text style={styles.listSubtitle}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={styles.listValue}>{value}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.faint} /> : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ states */

export function ErrorText({ message, onRetry }: { message: string | null; onRetry?: () => void }) {
  if (!message) return null;
  return (
    <View style={styles.error}>
      <Ionicons name="alert-circle" size={18} color={colors.bad} />
      <Text style={styles.errorText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8}>
          <Text style={styles.errorRetry}>{t('Retry')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action && onAction ? (
        <Button title={action} onPress={onAction} size="sm" style={{ marginTop: space.sm, paddingHorizontal: 22 }} />
      ) : null}
    </View>
  );
}

export function Skeleton({
  height = 16,
  width = '100%',
  radiusValue = radius.sm,
  style,
}: {
  height?: number;
  width?: number | `${number}%`;
  radiusValue?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [opacity] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View
      style={[{ height, width, borderRadius: radiusValue, backgroundColor: colors.cardHigh, opacity }, style]}
    />
  );
}

/* -------------------------------------------------------------------- misc */

export function Segmented({
  options,
  value,
  onChange,
  renderLabel = (option) => option,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  /** Display-only label, so translated labels never leak into stored values. */
  renderLabel?: (option: string) => string;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && styles.segmentActive]}>
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{renderLabel(option)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        style={({ pressed }) => [styles.stepperButton, pressed && { opacity: 0.6 }, value <= min && { opacity: 0.3 }]}>
        <Ionicons name="remove" size={20} color={colors.ink} />
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
      <Pressable
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        style={({ pressed }) => [styles.stepperButton, pressed && { opacity: 0.6 }, value >= max && { opacity: 0.3 }]}>
        <Ionicons name="add" size={20} color={colors.ink} />
      </Pressable>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  maxLength,
  multiline,
  autoCapitalize,
  autoCorrect,
  editable = true,
  accessory,
  style,
}: {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  editable?: boolean;
  accessory?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <View style={styles.fieldLabelRow}>
          <Text style={styles.fieldLabel}>{label}</Text>
          {accessory}
        </View>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        maxLength={maxLength}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        editable={editable}
        accessibilityLabel={label ?? placeholder}
        selectionColor={colors.accent}
        style={[styles.fieldInput, multiline && styles.fieldInputMultiline, !editable && { opacity: 0.6 }]}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function Artwork({
  seed,
  size,
  rounded = radius.md,
  style,
  showEmoji = true,
  emojiSize,
}: {
  seed: string;
  size?: number;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
  showEmoji?: boolean;
  emojiSize?: number;
}) {
  const cover = coverFor(seed);
  return (
    <LinearGradient
      colors={[...cover.colors]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.artwork,
        { borderRadius: rounded },
        size ? { width: size, height: size } : null,
        style,
      ]}>
      {showEmoji ? (
        <Text
          style={[
            styles.artworkEmoji,
            size ? { fontSize: size * 0.4 } : null,
            emojiSize ? { fontSize: emojiSize } : null,
          ]}>
          {cover.emoji}
        </Text>
      ) : null}
    </LinearGradient>
  );
}

export function Avatar({ name, size = 52 }: { name: string; size?: number }) {
  const cover = coverFor(name);
  const text = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'DF';
  return (
    <LinearGradient
      colors={[...cover.colors]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.34 }]}>{text}</Text>
    </LinearGradient>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityLabel={t('Close')} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.sheetHandle} />
          {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
          {children}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  ambientTop: {
    position: 'absolute',
    top: -180,
    right: -120,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(255,122,69,0.14)',
  },
  ambientBottom: {
    position: 'absolute',
    bottom: -220,
    left: -140,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(243,194,122,0.08)',
  },
  scrollContent: {
    padding: space.xl,
    paddingBottom: space.xxl,
    gap: space.lg,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  body: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  footer: {
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.glassLine,
    backgroundColor: 'rgba(11,10,9,0.55)',
    overflow: 'hidden',
  },
  footerWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18,16,14,0.42)',
  },
  footerInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
  },
  topBarBlur: {
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.glassLine,
    backgroundColor: 'rgba(11,10,9,0.35)',
    overflow: 'hidden',
    zIndex: 10,
  },
  topBarWash: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14,12,10,0.32)',
  },
  topBar: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    minHeight: 52,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: space.md, flex: 1 },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  topBarTitle: { ...type.subheading, color: colors.ink },
  topBarSubtitle: { ...type.small, color: colors.muted },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.65 },
  buttonBase: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    overflow: 'hidden',
  },
  buttonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  buttonText: { fontWeight: '700', letterSpacing: 0.1 },
  buttonTextLight: { color: '#1A0E09' },
  buttonTextDark: { color: colors.ink },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  card: {
    backgroundColor: colors.glass,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassLine,
    padding: space.lg,
    gap: space.md,
    ...shadow.card,
  },
  cardRaised: { backgroundColor: colors.glassStrong, borderColor: 'rgba(255,255,255,0.14)' },
  cardOutline: { backgroundColor: 'transparent', shadowOpacity: 0 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space.md,
    marginTop: space.sm,
  },
  sectionTitle: { ...type.heading, color: colors.ink },
  sectionCaption: { ...type.small, color: colors.muted, marginTop: 2 },
  sectionAction: { ...type.smallStrong, color: colors.accent },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  pillText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  chipText: { ...type.smallStrong, color: colors.muted },
  chipTextActive: { color: colors.accent },
  stat: { flex: 1, gap: 2 },
  statValue: { ...type.heading, color: colors.ink },
  statUnit: { ...type.small, color: colors.muted, fontWeight: '600' },
  statLabel: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.8 },
  progressTrack: { backgroundColor: colors.soft, overflow: 'hidden', width: '100%' },
  usage: { gap: 6 },
  usageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  usageLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  usageLabel: { ...type.small, color: colors.muted },
  usageValue: { ...type.smallStrong, color: colors.ink },
  usageLimit: { color: colors.faint, fontWeight: '400' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 13,
    minHeight: 54,
  },
  listRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  listIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  listTitle: { ...type.bodyStrong },
  listSubtitle: { ...type.small, color: colors.muted, marginTop: 1 },
  listValue: { ...type.smallStrong, color: colors.muted },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: 'rgba(255,111,97,0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,111,97,0.35)',
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  errorText: { ...type.small, color: colors.bad, flex: 1 },
  errorRetry: { ...type.smallStrong, color: colors.bad, textDecorationLine: 'underline' },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,122,69,0.35)',
    marginBottom: space.xs,
  },
  emptyTitle: { ...type.heading, color: colors.ink, textAlign: 'center' },
  emptyBody: { ...type.small, color: colors.muted, textAlign: 'center', lineHeight: 20, maxWidth: 280 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 4,
    gap: 4,
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.cardHigh },
  segmentText: { ...type.smallStrong, color: colors.muted },
  segmentTextActive: { color: colors.ink },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderRadius: radius.pill,
    padding: 4,
    gap: space.md,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardHigh,
  },
  stepperValue: { ...type.subheading, color: colors.ink, minWidth: 24, textAlign: 'center' },
  artwork: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artworkEmoji: { fontSize: 44 },
  field: { gap: 6 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  fieldLabel: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.8 },
  fieldInput: {
    minHeight: 48,
    backgroundColor: colors.cardHigh,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    color: colors.ink,
    fontSize: 15,
  },
  fieldInputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  fieldHint: { ...type.small, color: colors.faint },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#1A0E09', fontWeight: '800', letterSpacing: 0.5 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.md,
    gap: space.md,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    alignSelf: 'center',
    marginBottom: space.sm,
  },
  sheetTitle: { ...type.heading, color: colors.ink },
});
