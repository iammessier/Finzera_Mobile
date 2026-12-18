import React, { useCallback, useState } from 'react';
import { View, StyleSheet, RefreshControl, ScrollView, Pressable } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Hero,
  Title2,
  Body,
  Caption,
  Micro,
  Card,
  EmptyState,
  LoadingBlock,
} from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import {
  getCategorySummary,
  getSummary,
  listAccounts,
  listTransactions,
  type CategorySpend,
  type Transaction,
} from '../api/finance';
import { money, monthRange, shortDate } from '../utils/format';
import { errorMessage } from '../api/client';
import { colors, space, radius, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export function HomeScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [income, setIncome] = useState('0');
  const [expense, setExpense] = useState('0');
  const [net, setNet] = useState('0');
  const [balance, setBalance] = useState('0');
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [byCategory, setByCategory] = useState<CategorySpend[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { start, end } = monthRange();
      const [sumRes, accRes, txRes, catRes] = await Promise.all([
        getSummary(start, end),
        listAccounts(),
        listTransactions({ limit: 5 }),
        getCategorySummary(start, end).catch(() => ({ summary: [] as CategorySpend[] })),
      ]);
      const s = sumRes.summary;
      setIncome(String(s.totalIncome ?? '0'));
      setExpense(String(s.totalExpense ?? '0'));
      const rows = [...(catRes.summary || [])].filter((c) => parseFloat(c.totalAmount) > 0);
      // The backend only groups transactions that have a category; show the rest too,
      // so the bars add up to "Out".
      const categorised = rows.reduce((sum, c) => sum + parseFloat(c.totalAmount), 0);
      const uncategorised = parseFloat(String(s.totalExpense ?? '0')) - categorised;
      if (uncategorised > 0.005) {
        rows.push({
          categoryId: null,
          categoryName: 'Uncategorised',
          totalAmount: uncategorised.toFixed(2),
          transactionCount: 0,
        });
      }
      setByCategory(rows.sort((a, b) => parseFloat(b.totalAmount) - parseFloat(a.totalAmount)));
      setNet(String(s.netAmount ?? '0'));
      const bal = (accRes.accounts || []).reduce(
        (acc, a) => acc + parseFloat(String(a.balance || '0')),
        0
      );
      setBalance(String(bal));
      setRecent(txRes.transactions || []);
      setLoadError(null);
    } catch (e) {
      // Don't let a failed load look like an empty account.
      setLoadError(errorMessage(e, "Couldn't reach Finzera. Check your connection."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const first = user?.firstName || 'there';

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LoadingBlock />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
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
        showsVerticalScrollIndicator={false}
      >
        <Caption style={styles.brand}>FINZERA</Caption>
        <Body style={styles.hello}>Hey {first}</Body>
        {loadError ? (
          <Card style={{ marginBottom: space.lg, borderColor: colors.amber }}>
            <Body style={{ color: colors.amber }}>{loadError}</Body>
            <Caption style={{ marginTop: space.xs }}>Pull down to try again.</Caption>
          </Card>
        ) : null}
        <Micro>This month</Micro>
        <Hero style={styles.net}>{money(net)}</Hero>
        <Body style={styles.netLabel}>net so far</Body>

        <View style={styles.row}>
          <Card style={styles.stat}>
            <Micro>In</Micro>
            <Title2 style={{ color: colors.mint, marginTop: space.sm }}>{money(income)}</Title2>
          </Card>
          <Card style={styles.stat}>
            <Micro>Out</Micro>
            <Title2 style={{ color: colors.coral, marginTop: space.sm }}>{money(expense)}</Title2>
          </Card>
        </View>

        <Card style={{ marginTop: space.lg }}>
          <Micro>Accounts</Micro>
          <Title2 style={{ marginTop: space.sm }}>{money(balance)}</Title2>
          <Caption style={{ marginTop: space.xs }}>Combined balance</Caption>
        </Card>

        {byCategory.length > 0 ? (
          <Card style={{ marginTop: space.lg }}>
            <Micro>Spend by category</Micro>
            {byCategory.slice(0, 6).map((c) => {
              const max = parseFloat(byCategory[0].totalAmount) || 1;
              const pct = Math.max(4, (parseFloat(c.totalAmount) / max) * 100);
              return (
                <View key={c.categoryId ?? c.categoryName} style={{ marginTop: space.md }}>
                  <View style={styles.catRow}>
                    <Body style={{ flex: 1 }} >{c.categoryName}</Body>
                    <Body style={{ fontWeight: '600' }}>{money(c.totalAmount)}</Body>
                  </View>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                </View>
              );
            })}
            {byCategory.length > 6 ? (
              <Caption style={{ marginTop: space.md }}>
                +{byCategory.length - 6} more categories
              </Caption>
            ) : null}
          </Card>
        ) : null}

        <View style={styles.sectionHead}>
          <Title2>Recent</Title2>
          <Pressable onPress={() => navigation.navigate('MainTabs', { screen: 'Activity' })} hitSlop={12} style={{ minHeight: hit / 2, justifyContent: 'center' }}>
            <Caption style={{ color: colors.mint }}>See all</Caption>
          </Pressable>
        </View>

        {recent.length === 0 ? (
          <EmptyState title="No moves yet" subtitle="Add a spend or paycheck to light this up." />
        ) : (
          recent.map((t) => (
            <Pressable
              key={t.id}
              style={({ pressed }) => [styles.txRow, pressed && { opacity: 0.7 }]}
              onPress={() => navigation.navigate('EditTransaction', { transactionId: t.id })}
            >
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }}>{t.description || t.merchant || 'Transaction'}</Body>
                <Caption>{shortDate(t.date)}</Caption>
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
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xxxl },
  brand: { color: colors.mint, letterSpacing: 2, marginTop: space.md },
  hello: { color: colors.textSecondary, marginTop: space.sm, marginBottom: space.xl },
  net: { marginTop: space.sm },
  netLabel: { color: colors.textMuted, marginBottom: space.xl },
  row: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.xxl,
    marginBottom: space.md,
  },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  barTrack: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
    marginTop: space.xs,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: radius.full, backgroundColor: colors.coral },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: hit,
  },
});
