import { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { deepLinkToSubscriptions } from 'expo-iap';
import { accountApi, authApi, billingApi } from '../api/endpoints';
import type { BillingStatus, Me } from '../api/types';
import { Button, Card, ErrorText, Pill } from '../components/ui';
import { BILLING_SUPPORTED, PRO_PRODUCT_IDS } from '../lib/billing';
import { messageFor } from '../lib/errors';
import { IS_EXPO_GO } from '../lib/iap';
import { PRIVACY_URL, TERMS_URL } from '../lib/legal';
import { clearSession, ensureSession, saveToken } from '../lib/session';
import { colors, radius, space } from '../lib/theme';

export default function Settings() {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');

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
      setRecoveryNotice('Save this code somewhere safe. It replaces any earlier code and is shown only once.');
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const recover = async () => {
    if (!codeInput.trim()) {
      setError('Enter the recovery code from your other device.');
      return;
    }
    setError(null);
    setBusy('recover');
    try {
      const result = await authApi.recover(codeInput.trim());
      await saveToken(result.token);
      setRecoveryCode(result.recoveryCode);
      setCodeInput('');
      setRecoveryNotice('Account restored on this device. Save the new recovery code below.');
      await refresh();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(null);
    }
  };

  const manage = () => {
    if (IS_EXPO_GO) {
      setError('Managing a subscription needs the standalone DishFilm app, not Expo Go.');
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
      'Delete your account?',
      'This permanently deletes your account, previews, fridge items, recovery code and usage history. Your App Store subscription is not cancelled; you can restore it later with Restore purchases.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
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
    Linking.openURL(url).catch(() => setError('Could not open that link.'));
  };

  const plan = status?.plan ?? me?.plan ?? 'free';
  const pro = plan === 'pro';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Account</Text>
      <Text style={styles.title}>Plan and data</Text>

      <ErrorText message={error} />

      <Card>
        <View style={styles.row}>
          <Text style={styles.cardTitle}>DishFilm {pro ? 'Pro' : 'Free'}</Text>
          <Pill text={pro ? 'Pro' : 'Free'} tone={pro ? 'good' : 'neutral'} />
        </View>
        {pro && status?.planExpiresAt ? (
          <Text style={styles.body}>Active until {formatDate(status.planExpiresAt)}.</Text>
        ) : (
          <Text style={styles.body}>
            Free includes 3 previews, 10 photo analyses and 10 fridge scans each month. Pro raises them to 60, 200 and
            100.
          </Text>
        )}
        {BILLING_SUPPORTED ? (
          <>
            {pro ? (
              <Button title="Manage subscription" onPress={manage} />
            ) : (
              <Button title="Upgrade to Pro" onPress={() => router.push('/paywall')} />
            )}
            <Button title="Restore purchases" variant="secondary" onPress={() => router.push('/paywall')} />
          </>
        ) : (
          <Text style={styles.body}>Subscriptions are available in the iOS app only.</Text>
        )}
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Recovery code</Text>
        <Text style={styles.body}>
          Use a recovery code to sign in to this account on another device. Each code works once and is shown only
          once.
        </Text>

        {recoveryCode ? (
          <View style={styles.codeBox}>
            <Text selectable style={styles.code}>
              {recoveryCode}
            </Text>
          </View>
        ) : null}
        {recoveryNotice ? <Text style={styles.notice}>{recoveryNotice}</Text> : null}

        <Button
          title={busy === 'recovery' ? 'Creating…' : recoveryCode ? 'Create a new code' : 'Create recovery code'}
          loading={busy === 'recovery'}
          disabled={busy !== null}
          onPress={createRecoveryCode}
        />

        <Text style={styles.divider}>Restore this account on a new device</Text>
        <TextInput
          style={styles.input}
          value={codeInput}
          onChangeText={setCodeInput}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={busy === null}
        />
        <Button
          title={busy === 'recover' ? 'Restoring…' : 'Use recovery code'}
          variant="secondary"
          loading={busy === 'recover'}
          disabled={busy !== null || !codeInput.trim()}
          onPress={recover}
        />
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Legal</Text>
        <Pressable onPress={() => open(TERMS_URL)} accessibilityRole="link">
          <Text style={styles.link}>Terms of Use</Text>
        </Pressable>
        <Pressable onPress={() => open(PRIVACY_URL)} accessibilityRole="link">
          <Text style={styles.link}>Privacy Policy</Text>
        </Pressable>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Delete account</Text>
        <Text style={styles.body}>
          Permanently deletes this account and all of its data. This cannot be undone. Your App Store subscription
          stays active until you cancel it in the App Store.
        </Text>
        <Button
          title={busy === 'delete' ? 'Deleting…' : 'Delete my account'}
          variant="danger"
          loading={busy === 'delete'}
          disabled={busy !== null}
          onPress={deleteAccount}
        />
      </Card>
    </ScrollView>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: space.xl, gap: space.lg, paddingBottom: 48 },
  kicker: { color: colors.accent, fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  cardTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  body: { fontSize: 15, color: colors.muted, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  codeBox: {
    backgroundColor: colors.soft,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  code: { fontSize: 20, letterSpacing: 2, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  notice: { fontSize: 13, color: colors.good, lineHeight: 19 },
  divider: { marginTop: space.sm, fontSize: 13, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    backgroundColor: colors.card,
    color: colors.ink,
    fontSize: 16,
  },
  link: { color: colors.accent, fontSize: 15, fontWeight: '600', paddingVertical: 4 },
});
