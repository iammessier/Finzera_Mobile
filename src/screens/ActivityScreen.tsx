import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Pressable } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Chip, EmptyState, LoadingBlock } from '../components/ui';
import { listTransactions, type Transaction } from '../api/finance';
import { money, shortDate } from '../utils/format';
import { colors, space, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Filter = 'all' | 'expense' | 'income';

export function ActivityScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await listTransactions({
        limit: 50,
        type: filter === 'all' ? undefined : filter,
      });
      setItems(res.transactions || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Title>Activity</Title>
        <Caption style={{ marginTop: space.sm, color: colors.textSecondary }}>
          Tap a row to edit or delete
        </Caption>
        <View style={styles.chips}>
          {(['all', 'expense', 'income'] as Filter[]).map((f) => (
            <Chip
              key={f}
              label={f === 'all' ? 'All' : f === 'expense' ? 'Spend' : 'Income'}
              active={filter === f}
              tone={f === 'income' ? 'mint' : f === 'expense' ? 'coral' : 'neutral'}
              onPress={() => setFilter(f)}
            />
          ))}
        </View>
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={colors.mint}
            />
          }
          ListEmptyComponent={
            <EmptyState title="Nothing here" subtitle="Your transactions will land in this feed." />
          }
          renderItem={({ item: t }) => (
            <Pressable
              onPress={() => navigation.navigate('EditTransaction', { transactionId: t.id })}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            >
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }}>{t.description || t.merchant || 'Transaction'}</Body>
                <Caption>
                  {shortDate(t.date)}
                  {t.merchant ? ` · ${t.merchant}` : ''}
                </Caption>
              </View>
              <Body
                style={{
                  color: t.type === 'income' ? colors.mint : colors.text,
                  fontWeight: '600',
                }}
              >
                {t.type === 'income' ? '+' : '−'}
                {money(t.amount, t.currency)}
              </Body>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  chips: { flexDirection: 'row', gap: space.sm, marginTop: space.lg, flexWrap: 'wrap' },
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
