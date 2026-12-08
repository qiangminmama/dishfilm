import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { deepLinkToSubscriptions } from 'expo-iap';
import Constants from 'expo-constants';
import { accountApi, authApi, billingApi } from '../api/endpoints';
import type { BillingStatus, Me } from '../api/types';
import {
  Button,
  Card,
  Divider,
  ErrorText,
  Field,
  ListRow,
  Pill,
  Screen,
  Segmented,
  Skeleton,
  TopBar,
  UsageMeter,
} from '../components/ui';
import { BILLING_SUPPORTED, PRO_PRODUCT_IDS, isProPlan } from '../lib/billing';
import { messageFor } from '../lib/errors';
import { t, useI18n, type Lang } from '../lib/i18n';
import { IAP_AVAILABLE } from '../lib/iap';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { clearSession, ensureSession, saveToken } from '../lib/session';
import { applyUpdate, checkForUpdate, updateInfo } from '../lib/updates';
import { colors, gradients, radius, space, type } from '../lib/theme';

export default function Settings() {
  const { lang, setLanguage } = useI18n();
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [updateState, setUpdateState] = useState<'idle' | 'checking' | 'ready'>('idle');

  const refresh = useCallback(async () => {
    try {
      const [nextMe, nextStatus] = await Promise.all([accountApi.me(), billingApi.status()]);
      setMe(nextMe);
      setStatus(nextStatus);
    } catch (e) {
      setError(messageFor(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const createRecoveryCode = async () => {
    setError(null);
    setBusy('recovery');
    try {
      const result = await accountApi.createRecoveryCode();
      setRecoveryCode(result.code);
      setRecoveryNotice(t('Save this code somewhere safe. It replaces any earlier code and is shown only once.'));
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const recover = async () => {
    if (!codeInput.trim()) {
      setError(t('Enter the recovery code from your other device.'));
      return;
    }
    setError(null);
    setBusy('recover');
    try {
      const result = await authApi.recover(codeInput.trim());
      await saveToken(result.token);
      setRecoveryCode(result.recoveryCode);
      setCodeInput('');
      setRecoveryNotice(t('Account restored on this device. Save the new recovery code below.'));
      await refresh();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const manage = () => {
    if (!IAP_AVAILABLE) {
      setError(t('Managing a subscription needs the DishFilm app installed from the App Store.'));
      return;
    }
    try {
      deepLinkToSubscriptions({
        skuAndroid: PRO_PRODUCT_IDS[0],
        packageNameAndroid: 'com.dishfilm.app',
      }).catch((e) => setError(messageFor(e)));
    } catch (e) {
      setError(messageFor(e));
    }
  };

  const deleteAccount = () => {
    Alert.alert(
      t('Delete your account?'),
      t(
        'This permanently deletes your account, previews, fridge items, recovery code and usage history. Your App Store subscription is not cancelled; you can restore it later with Restore purchases.',
      ),
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Delete'),
          style: 'destructive',
          onPress: async () => {
            setError(null);
            setBusy('delete');
            try {
              await accountApi.deleteAccount();
              await clearSession();
              await ensureSession();
              router.replace('/');
            } catch (e) {
              setError(messageFor(e));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setError(t('Could not open that link.')));
  };

  const checkUpdates = async () => {
    setError(null);
    setUpdateState('checking');
    const result = await checkForUpdate();
    if (result === 'downloaded') {
      setUpdateState('ready');
      Alert.alert(
        t('Update downloaded'),
        t('Restart DishFilm to apply the latest update.'),
        [
          { text: t('Later'), style: 'cancel' },
          { text: t('Restart now'), onPress: () => applyUpdate().catch(() => setError(t('Could not restart.'))) },
        ],
      );
    } else if (result === 'current') {
      setUpdateState('idle');
      Alert.alert(t('You are up to date'), t('This build is the latest available.'));
    } else if (result === 'unsupported') {
      setUpdateState('idle');
      setError(t('Online updates are only available in the installed app.'));
    } else {
      setUpdateState('idle');
      setError(t('Could not check for updates. Try again later.'));
    }
  };

  const plan = status?.plan ?? me?.plan ?? 'free';
  const pro = isProPlan(plan);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const buildNumber = Constants.expoConfig?.ios?.buildNumber ?? '—';
  const update = updateInfo();

  return (
    <Screen scroll header={<TopBar title={t('Profile')} subtitle={t('Plan, recovery and legal')} />}>
      <View style={styles.profile}>
        <LinearGradient
          colors={[...gradients.ember]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.avatar}>
          <Ionicons name="flame" size={30} color="#1A0E09" />
        </LinearGradient>
        <View style={styles.flex}>
          <Text style={styles.name}>{t('DishFilm account')}</Text>
          <Text style={styles.userId} numberOfLines={1} selectable>
            {me?.userId ?? t('Connecting to your studio…')}
          </Text>
        </View>
        <Pill text={pro ? t('Pro') : t('Free')} tone={pro ? 'good' : 'neutral'} icon={pro ? 'sparkles' : undefined} />
      </View>

      <ErrorText message={error} />

      <View style={styles.planCard}>
        <LinearGradient
          colors={pro ? ['#2A1B12', '#17130F'] : [...gradients.surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.planGlow} />
        <View style={styles.planHeader}>
          <View style={styles.flex}>
            <Text style={styles.planKicker}>{pro ? t('Active subscription') : t('Your plan')}</Text>
            <Text style={styles.planTitle}>{pro ? t('DishFilm Pro') : t('DishFilm Free')}</Text>
          </View>
          <View style={[styles.planIcon, pro && { backgroundColor: 'rgba(243,194,122,0.14)' }]}>
            <Ionicons name={pro ? 'sparkles' : 'leaf-outline'} size={20} color={pro ? colors.gold : colors.sage} />
          </View>
        </View>

        {pro && status?.planExpiresAt ? (
          <Text style={styles.planBody}>{t('Active until {date}.', { date: formatDate(status.planExpiresAt) })}</Text>
        ) : (
          <Text style={styles.planBody}>
            {t(
              'Free includes 3 previews, 10 photo analyses and 10 fridge scans each month. Pro raises them to 60, 200 and 100.',
            )}
          </Text>
        )}

        {me ? (
          <View style={styles.meters}>
            <UsageMeter
              icon="videocam-outline"
              label={t('Video previews')}
              used={me.previews.used}
              limit={me.previews.limit}
            />
            <UsageMeter
              icon="scan-outline"
              label={t('Photo analyses')}
              used={me.recognitions.used}
              limit={me.recognitions.limit}
            />
          </View>
        ) : (
          <View style={styles.meters}>
            <Skeleton height={14} width="50%" />
            <Skeleton height={6} />
          </View>
        )}

        {BILLING_SUPPORTED ? (
          <View style={styles.planActions}>
            {pro ? (
              <Button
                title={t('Manage subscription')}
                variant="secondary"
                icon="settings-outline"
                size="sm"
                onPress={manage}
              />
            ) : (
              <Button
                title={t('Upgrade to Pro')}
                icon="sparkles"
                size="sm"
                onPress={() => router.push('/paywall')}
              />
            )}
            <Button
              title={t('Restore purchases')}
              variant="ghost"
              size="sm"
              onPress={() => router.push('/paywall')}
              style={styles.restoreButton}
            />
          </View>
        ) : (
          <Text style={styles.fine}>{t('Subscriptions are available in the iOS app only.')}</Text>
        )}
      </View>

      <Card style={styles.languageCard}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <Ionicons name="language-outline" size={17} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sectionTitle}>{t('Language')}</Text>
            <Text style={styles.sectionCaption}>{t('App language')}</Text>
          </View>
        </View>
        <Segmented
          options={['en', 'zh']}
          value={lang}
          onChange={(next) => setLanguage(next as Lang)}
          renderLabel={(option) => (option === 'zh' ? '简体中文' : 'English')}
        />
      </Card>

      <Card style={styles.recovery}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <Ionicons name="key-outline" size={17} color={colors.accent} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.sectionTitle}>{t('Recovery code')}</Text>
            <Text style={styles.sectionCaption}>{t('Move this account to another device')}</Text>
          </View>
        </View>

        <Text style={styles.body}>
          {t('Each code works once and is shown only once. Create a code before you change phones.')}
        </Text>

        {recoveryCode ? (
          <View style={styles.codeBox}>
            <Text selectable style={styles.code}>
              {recoveryCode}
            </Text>
            <Text style={styles.codeHint}>{t('Tap and hold to copy')}</Text>
          </View>
        ) : null}
        {recoveryNotice ? <Text style={styles.notice}>{recoveryNotice}</Text> : null}

        <Button
          title={
            busy === 'recovery'
              ? t('Creating…')
              : recoveryCode
                ? t('Create a new code')
                : t('Create recovery code')
          }
          variant="secondary"
          loading={busy === 'recovery'}
          disabled={busy !== null}
          onPress={createRecoveryCode}
        />

        <Divider style={styles.divider} />

        <Text style={styles.label}>{t('Restore on this device')}</Text>
        <Field
          value={codeInput}
          onChangeText={setCodeInput}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          editable={busy === null}
        />
        <Button
          title={busy === 'recover' ? t('Restoring…') : t('Use recovery code')}
          variant="ghost"
          loading={busy === 'recover'}
          disabled={busy !== null || !codeInput.trim()}
          onPress={recover}
        />
      </Card>

      <Card style={styles.rowsCard}>
        <ListRow
          icon="cloud-download-outline"
          title={t('Online update')}
          value={
            updateState === 'checking'
              ? t('Checking…')
              : updateState === 'ready'
                ? t('Restart to apply')
                : update.channel
          }
          onPress={updateState === 'checking' ? undefined : checkUpdates}
        />
        <ListRow
          icon="information-circle-outline"
          title={t('Version')}
          value={`${version} (${buildNumber})`}
        />
        <ListRow
          icon="layers-outline"
          title={t('Runtime')}
          value={update.runtimeVersion ?? t('embedded')}
          last
        />
      </Card>

      <Card style={styles.rowsCard}>
        <ListRow
          icon="document-text-outline"
          title={t('Terms of Use')}
          onPress={() => open(TERMS_URL)}
        />
        <ListRow
          icon="shield-checkmark-outline"
          title={t('Privacy Policy')}
          onPress={() => open(PRIVACY_URL)}
        />
        <ListRow icon="information-circle-outline" title={t('App version')} value={`${version} (${buildNumber})`} last />
      </Card>

      <Card style={styles.dangerCard}>
        <Text style={styles.dangerTitle}>{t('Delete account')}</Text>
        <Text style={styles.body}>
          {t(
            'Permanently deletes this account and all of its data. This cannot be undone. Your App Store subscription stays active until you cancel it in the App Store.',
          )}
        </Text>
        <Button
          title={busy === 'delete' ? t('Deleting…') : t('Delete my account')}
          variant="danger"
          icon="trash-outline"
          loading={busy === 'delete'}
          disabled={busy !== null}
          onPress={deleteAccount}
        />
      </Card>

      <Pressable onPress={() => open(PRIVACY_URL)} accessibilityRole="link">
        <Text style={styles.footer}>{t('Made for small kitchens · Privacy')}</Text>
      </Pressable>
    </Screen>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...type.heading, color: colors.ink },
  userId: { ...type.small, color: colors.faint, marginTop: 2 },
  planCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    padding: space.lg,
    gap: space.lg,
    overflow: 'hidden',
  },
  planGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,122,69,0.12)',
    right: -70,
    top: -90,
  },
  planHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  planKicker: { ...type.kicker, color: colors.gold },
  planTitle: { ...type.title, color: colors.ink, marginTop: 2 },
  planIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(169,183,139,0.12)',
  },
  planBody: { ...type.small, color: colors.muted },
  meters: { gap: space.md },
  planActions: { gap: space.xs, alignItems: 'stretch' },
  restoreButton: { alignSelf: 'center' },
  fine: { ...type.small, color: colors.faint },
  recovery: { gap: space.md },
  languageCard: { gap: space.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  sectionTitle: { ...type.bodyStrong, color: colors.ink },
  sectionCaption: { ...type.tiny, color: colors.faint, marginTop: 1 },
  body: { ...type.small, color: colors.muted, lineHeight: 20 },
  codeBox: {
    backgroundColor: colors.cardHigh,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: 2,
  },
  code: { ...type.heading, color: colors.accent, letterSpacing: 2, textAlign: 'center' },
  codeHint: { ...type.tiny, color: colors.faint, textAlign: 'center', fontWeight: '500' },
  notice: { ...type.small, color: colors.good },
  divider: { marginVertical: space.xs },
  label: { ...type.tiny, color: colors.faint, textTransform: 'uppercase', letterSpacing: 0.8 },
  rowsCard: { paddingHorizontal: space.lg, paddingVertical: 0, gap: 0 },
  dangerCard: { gap: space.md, borderColor: 'rgba(255,111,97,0.28)' },
  dangerTitle: { ...type.bodyStrong, color: colors.bad },
  footer: { ...type.tiny, color: colors.faint, textAlign: 'center', fontWeight: '500', paddingBottom: space.lg },
});
