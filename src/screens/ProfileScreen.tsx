import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Title,
  Body,
  Caption,
  Card,
  Button,
  Micro,
  LoadingBlock,
} from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { listAccounts, listWorkspaces, type Account, type Workspace } from '../api/finance';
import { money } from '../utils/format';
import { API_BASE_URL } from '../config';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, signOut } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [w, a] = await Promise.all([listWorkspaces(), listAccounts()]);
          setWorkspaces(w.workspaces || []);
          setAccounts(a.accounts || []);
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      })();
    }, [])
  );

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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>You</Title>
        <Body style={styles.sub}>
          {user?.firstName} {user?.lastName}
        </Body>
        <Caption>{user?.email}</Caption>
        {user?.isEmailVerified === false ? (
          <Caption style={{ color: colors.amber, marginTop: space.sm }}>
            Email not verified yet — check your inbox for soft-launch access.
          </Caption>
        ) : null}

        <Card style={{ marginTop: space.xl }}>
          <Micro>Workspace</Micro>
          <Body style={{ marginTop: space.sm, fontWeight: '600' }}>
            {workspaces[0]?.name || 'Personal'}
          </Body>
          {workspaces[0]?.plan ? (
            <Caption style={{ marginTop: space.xs }}>Plan: {workspaces[0].plan}</Caption>
          ) : (
            <Caption style={{ marginTop: space.xs }}>Soft-launch free tier</Caption>
          )}
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Micro>Accounts</Micro>
          {accounts.length === 0 ? (
            <Caption style={{ marginTop: space.sm }}>None yet — Add creates Cash automatically.</Caption>
          ) : (
            accounts.map((a) => (
              <View key={a.id} style={styles.accRow}>
                <Body>{a.name}</Body>
                <Body style={{ fontWeight: '600' }}>{money(a.balance, a.currency)}</Body>
              </View>
            ))
          )}
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Micro>API</Micro>
          <Caption style={{ marginTop: space.sm }}>{API_BASE_URL}</Caption>
        </Card>

        <View style={{ height: space.xl }} />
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
});
