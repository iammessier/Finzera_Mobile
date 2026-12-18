import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView, Pressable } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Card, Button, Chip, Micro, LoadingBlock } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { useSettings, CURRENCIES } from '../settings/SettingsContext';
import { listAccounts, listWorkspaces, type Account, type Workspace } from '../api/finance';
import { getPlan, type PlanStatus } from '../api/billing';
import { money } from '../utils/format';
import { API_BASE_URL } from '../config';
import { colors, space, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function LinkRow({ label, detail, onPress }: { label: string; detail?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}>
      <Body style={{ flex: 1 }}>{label}</Body>
      {detail ? <Caption>{detail}</Caption> : null}
      <Caption style={{ color: colors.textMuted, marginLeft: space.sm }}>›</Caption>
    </Pressable>
  );
}

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, activeWorkspaceId, signOut } = useAuth();
  const { currency, setCurrency } = useSettings();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [plan, setPlan] = useState<PlanStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [w, a, p] = await Promise.all([
            listWorkspaces(),
            listAccounts(),
            getPlan().catch(() => null),
          ]);
          setWorkspaces(w.workspaces || []);
          setAccounts(a.accounts || []);
          setPlan(p);
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      })();
    }, [])
  );

  // The workspace in the session token, not just the first in the list.
  const active = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  const onSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingBlock />
      </SafeAreaView>
    );
  }

  const quota = plan?.limits.nl2sqlQueriesPerDay;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>You</Title>
        <Body style={styles.sub}>
          {user?.firstName} {user?.lastName}
        </Body>
        <Caption>{user?.email}</Caption>
        {user?.isEmailVerified === false ? (
          <Pressable onPress={() => navigation.navigate('VerifyEmail')}>
            <Caption style={{ color: colors.amber, marginTop: space.sm }}>
              Email not verified yet. Tap to verify or get a new link.
            </Caption>
          </Pressable>
        ) : null}

        <Card style={{ marginTop: space.xl }}>
          <Micro>Workspace</Micro>
          <Body style={{ marginTop: space.sm, fontWeight: '600' }}>{active?.name || 'Personal'}</Body>
          <Caption style={{ marginTop: space.xs }}>
            {capitalize(plan?.plan ?? active?.plan ?? 'free')} plan
            {quota !== undefined ? ` · ${quota == null ? 'unlimited' : quota} Ask questions a day` : ''}
          </Caption>
          <View style={{ height: space.sm }} />
          <LinkRow
            label="Workspaces & members"
            detail={workspaces.length > 1 ? String(workspaces.length) : undefined}
            onPress={() => navigation.navigate('Workspaces')}
          />
          <LinkRow label="Plan & upgrade" onPress={() => navigation.navigate('Plan')} />
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Micro>Accounts</Micro>
          {accounts.length === 0 ? (
            <Caption style={{ marginTop: space.sm }}>None yet. Add one, or Add creates Cash for you.</Caption>
          ) : (
            accounts.map((a) => (
              <View key={a.id} style={styles.accRow}>
                <Body>{a.name}</Body>
                <Body style={{ fontWeight: '600' }}>{money(a.balance, a.currency)}</Body>
              </View>
            ))
          )}
          <View style={{ height: space.sm }} />
          <LinkRow label="Manage accounts" onPress={() => navigation.navigate('Accounts')} />
          <LinkRow label="Manage categories" onPress={() => navigation.navigate('Categories')} />
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Micro>Currency for new entries</Micro>
          <View style={styles.chips}>
            {CURRENCIES.map((c) => (
              <Chip key={c} label={c} active={currency === c} onPress={() => void setCurrency(c)} />
            ))}
          </View>
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Micro>API</Micro>
          <Caption style={{ marginTop: space.sm }}>{API_BASE_URL}</Caption>
        </Card>

        <View style={{ height: space.xl }} />
        <Button
          label="Import bank statement"
          variant="secondary"
          onPress={() => navigation.navigate('ImportStatement')}
        />
        <View style={{ height: space.md }} />
        <Button
          label="Import CSV"
          variant="secondary"
          onPress={() => navigation.navigate('ImportCsv')}
        />
        <View style={{ height: space.md }} />
        <Button label="Sign out" variant="danger" onPress={onSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { marginTop: space.sm, fontWeight: '600' },
  accRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space.md,
    alignItems: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: hit,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
