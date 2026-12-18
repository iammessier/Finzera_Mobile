import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Chip, EmptyState, LoadingBlock } from '../components/ui';
import {
  categoryLabel,
  listAccounts,
  listCategories,
  listTransactions,
  sortCategoriesAsTree,
  type Account,
  type Category,
  type Transaction,
} from '../api/finance';
import { errorMessage } from '../api/client';
import { money, shortDate, PERIOD_LABEL, periodRange, type Period } from '../utils/format';
import { colors, space, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type TypeFilter = 'all' | 'expense' | 'income';
const PAGE = 30;

export function ActivityScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [period, setPeriod] = useState<Period>('all');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [accountId, setAccountId] = useState<string | undefined>();
  const [showFilters, setShowFilters] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Ignore responses from a filter set that is no longer current.
  const requestId = useRef(0);

  const filters = useCallback(
    () => ({
      type: typeFilter === 'all' ? undefined : typeFilter,
      categoryId,
      accountId,
      ...periodRange(period),
    }),
    [typeFilter, categoryId, accountId, period]
  );

  const loadFirst = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const res = await listTransactions({ ...filters(), limit: PAGE, offset: 0 });
      if (id !== requestId.current) return;
      setItems(res.transactions || []);
      setTotal(Number(res.total) || 0);
      setLoadError(null);
    } catch (e) {
      if (id === requestId.current) {
        setItems([]);
        setTotal(0);
        setLoadError(errorMessage(e, "Couldn't load transactions. Check your connection."));
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [filters]);

  const loadMore = async () => {
    if (loadingMore || loading || items.length >= total) return;
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const res = await listTransactions({ ...filters(), limit: PAGE, offset: items.length });
      if (id !== requestId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...(res.transactions || []).filter((t) => !seen.has(t.id))];
      });
      setTotal(Number(res.total) || 0);
    } catch {
      // keep what we have; the user can pull to refresh
    } finally {
      setLoadingMore(false);
    }
  };

  // Filter options: once per visit, not on every filter change (the API is rate limited).
  useFocusEffect(
    useCallback(() => {
      Promise.all([listCategories(), listAccounts()])
        .then(([c, a]) => {
          setCategories(c.categories || []);
          setAccounts(a.accounts || []);
        })
        .catch(() => undefined);
    }, [])
  );

  useFocusEffect(
    useCallback(() => {
      loadFirst();
    }, [loadFirst])
  );

  // Show the spinner when filters change (focus reloads stay quiet).
  useEffect(() => {
    setLoading(true);
  }, [typeFilter, period, categoryId, accountId]);

  const activeExtra = (categoryId ? 1 : 0) + (accountId ? 1 : 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Title>Activity</Title>
        <Caption style={{ marginTop: space.sm, color: colors.textSecondary }}>
          {total > 0 ? `${total} transaction${total === 1 ? '' : 's'} · ` : ''}Tap a row to edit
        </Caption>
        <View style={styles.chips}>
          {(['all', 'expense', 'income'] as TypeFilter[]).map((f) => (
            <Chip
              key={f}
              label={f === 'all' ? 'All' : f === 'expense' ? 'Spend' : 'Income'}
              active={typeFilter === f}
              tone={f === 'income' ? 'mint' : f === 'expense' ? 'coral' : 'neutral'}
              onPress={() => setTypeFilter(f)}
            />
          ))}
          <Chip
            label={`Filters${activeExtra ? ` (${activeExtra})` : ''}`}
            active={showFilters || activeExtra > 0}
            onPress={() => setShowFilters((v) => !v)}
          />
        </View>
        <View style={styles.chips}>
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => (
            <Chip key={p} label={PERIOD_LABEL[p]} active={period === p} onPress={() => setPeriod(p)} />
          ))}
        </View>
        {showFilters ? (
          <ScrollView style={{ maxHeight: 240 }} nestedScrollEnabled>
            {accounts.length > 0 ? (
              <>
                <Caption style={{ marginTop: space.md }}>Account</Caption>
                <View style={styles.chips}>
                  <Chip label="Any" active={!accountId} onPress={() => setAccountId(undefined)} />
                  {accounts.map((a) => (
                    <Chip
                      key={a.id}
                      label={a.name}
                      active={accountId === a.id}
                      onPress={() => setAccountId(a.id)}
                    />
                  ))}
                </View>
              </>
            ) : null}
            <Caption style={{ marginTop: space.md }}>Category</Caption>
            <View style={styles.chips}>
              <Chip label="Any" active={!categoryId} onPress={() => setCategoryId(undefined)} />
              {sortCategoriesAsTree(categories).map((c) => (
                <Chip
                  key={c.id}
                  label={categoryLabel(c, categories)}
                  active={categoryId === c.id}
                  onPress={() => setCategoryId(c.id)}
                />
              ))}
            </View>
          </ScrollView>
        ) : null}
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(t) => t.id}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadFirst();
              }}
              tintColor={colors.mint}
            />
          }
          ListEmptyComponent={
            loadError ? (
              <EmptyState title="Couldn't load" subtitle={`${loadError} Pull down to try again.`} />
            ) : (
              <EmptyState title="Nothing here" subtitle="No transactions match these filters." />
            )
          }
          ListFooterComponent={
            loadingMore ? <ActivityIndicator color={colors.mint} style={{ marginTop: space.lg }} /> : undefined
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
                  {t.isPending ? ' · pending' : ''}
                  {t.isRecurring ? ' · recurring' : ''}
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
  chips: { flexDirection: 'row', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' },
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
