import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, EmptyState, LoadingBlock } from '../components/ui';
import { listAccounts, type Account } from '../api/finance';
import { money } from '../utils/format';
import { colors, space, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Accounts'>;

export const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit_card: 'Credit card',
  cash: 'Cash',
  investment: 'Investment',
  other: 'Other',
};

export function AccountsScreen({ navigation }: Props) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      listAccounts()
        .then((r) => setAccounts(r.accounts || []))
        .catch(() => setAccounts([]))
        .finally(() => setLoading(false));
    }, [])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Accounts</Title>
        <Caption style={{ marginTop: space.sm }}>Bank accounts, cards, cash and wallets.</Caption>
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={accounts}
          keyExtractor={(a) => a.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <EmptyState title="No accounts yet" subtitle="Add one to track its balance." />
          }
          renderItem={({ item: a }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() => navigation.navigate('AccountForm', { accountId: a.id })}
            >
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }}>{a.name}</Body>
                <Caption>
                  {ACCOUNT_TYPE_LABEL[a.type] ?? a.type}
                  {a.institution ? ` · ${a.institution}` : ''}
                  {a.lastFourDigits ? ` · ••${a.lastFourDigits}` : ''}
                </Caption>
              </View>
              <Body style={{ fontWeight: '600' }}>{money(a.balance, a.currency)}</Body>
            </Pressable>
          )}
          ListFooterComponent={
            <View style={{ marginTop: space.xl }}>
              <Button label="Add account" onPress={() => navigation.navigate('AccountForm', {})} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  list: { paddingHorizontal: space.xl, paddingBottom: space.xxxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: hit,
  },
});
