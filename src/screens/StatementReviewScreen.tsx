import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Alert, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, Card, Micro, Chip, BodyEm } from '../components/ui';
import { categoryLabel, listCategories, sortCategoriesAsTree, type Category } from '../api/finance';
import {
  commitStatementImport,
  discardStatementImport,
  getStatementImport,
  type StatementImport,
  type StatementRow,
} from '../api/statements';
import { errorMessage } from '../api/client';
import { money, shortDate } from '../utils/format';
import { colors, radius, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'StatementReview'>;

type Decision = { include: boolean; categoryId: string | null; type: 'income' | 'expense' };
type Filter = 'review' | 'all' | 'duplicates';

const POLL_MS = 1500;

function sourceLabel(row: StatementRow): string {
  if (!row.suggestedCategoryId) return 'No guess';
  const pct = `${Math.round(row.confidence * 100)}%`;
  switch (row.source) {
    case 'learned':
      return `You filed this before · ${pct}`;
    case 'rule':
      return `Matched by name · ${pct}`;
    case 'llm':
      return `AI guess · ${pct}`;
    default:
      return pct;
  }
}

export function StatementReviewScreen({ navigation, route }: Props) {
  const { importId } = route.params;
  const [imp, setImp] = useState<StatementImport | null>(null);
  const [rows, setRows] = useState<StatementRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [filter, setFilter] = useState<Filter>('review');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [committing, setCommitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // load() schedules itself while the statement is being read.
  const loadRef = useRef<() => void>(() => undefined);

  const load = useCallback(async () => {
    try {
      const res = await getStatementImport(importId);
      setImp(res.import);
      setLoadError(null);
      if (res.import.status === 'processing') {
        timer.current = setTimeout(() => loadRef.current(), POLL_MS);
        return;
      }
      if (res.import.status === 'review') {
        setRows(res.rows);
        setDecisions((prev) => {
          if (Object.keys(prev).length) return prev;
          const next: Record<string, Decision> = {};
          for (const r of res.rows) {
            next[r.id] = { include: r.duplicateKind !== 'exact', categoryId: r.suggestedCategoryId, type: r.type };
          }
          return next;
        });
        setFilter(res.rows.some((r) => r.needsReview) ? 'review' : 'all');
      }
    } catch (e) {
      setLoadError(errorMessage(e, 'Could not load this statement.'));
    }
  }, [importId]);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    // First load on the next tick; later loads are scheduled by load() itself.
    timer.current = setTimeout(() => loadRef.current(), 0);
    listCategories()
      .then((c) => setCategories(sortCategoriesAsTree(c.categories || [])))
      .catch(() => undefined);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const counts = useMemo(() => {
    const review = rows.filter((r) => r.needsReview).length;
    const duplicates = rows.filter((r) => r.duplicateKind).length;
    const included = rows.filter((r) => decisions[r.id]?.include).length;
    const uncategorised = rows.filter((r) => decisions[r.id]?.include && !decisions[r.id]?.categoryId).length;
    return { review, duplicates, included, uncategorised, auto: rows.length - review - rows.filter((r) => r.duplicateKind === 'exact').length };
  }, [rows, decisions]);

  const visible = useMemo(() => {
    if (filter === 'review') return rows.filter((r) => r.needsReview);
    if (filter === 'duplicates') return rows.filter((r) => r.duplicateKind);
    return rows;
  }, [rows, filter]);

  const setDecision = (id: string, patch: Partial<Decision>) =>
    setDecisions((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const doCommit = async () => {
    setCommitting(true);
    try {
      const res = await commitStatementImport(importId, {
        rows: rows.map((r) => ({ id: r.id, ...decisions[r.id] })),
      });
      const parts = [`Imported ${res.imported} transaction${res.imported === 1 ? '' : 's'}.`];
      if (res.skipped) parts.push(`${res.skipped} skipped.`);
      if (res.failed) parts.push(`${res.failed} failed.`);
      if (res.learned) parts.push(`Remembered ${res.learned} merchant${res.learned === 1 ? '' : 's'} for next time.`);
      Alert.alert('Statement imported', parts.join(' '));
      navigation.navigate('MainTabs', { screen: 'Activity' });
    } catch (e) {
      Alert.alert('Import failed', errorMessage(e, 'Could not import the statement.'));
    } finally {
      setCommitting(false);
    }
  };

  const onCommit = () => {
    if (counts.included === 0) {
      Alert.alert('Nothing selected', 'Every row is skipped. Include at least one, or discard the statement.');
      return;
    }
    if (counts.uncategorised > 0) {
      Alert.alert(
        'Some rows have no category',
        `${counts.uncategorised} row(s) will be imported without a category. You can set one later.`,
        [
          { text: 'Go back', style: 'cancel' },
          { text: 'Import anyway', onPress: doCommit },
        ]
      );
      return;
    }
    doCommit();
  };

  const onDiscard = () => {
    Alert.alert('Discard this statement?', 'Nothing will be imported, and the rows read from it are deleted.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          try {
            await discardStatementImport(importId);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Could not discard', errorMessage(e, 'Try again.'));
          }
        },
      },
    ]);
  };

  const catName = (id: string | null) => {
    if (!id) return null;
    const c = categories.find((x) => x.id === id);
    return c ? categoryLabel(c, categories) : null;
  };

  // ---------- Waiting / failed states ----------

  if (!imp || imp.status === 'processing') {
    const reading = !imp || imp.stage === 'reading';
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.center}>
          {loadError ? (
            <>
              <Body style={{ color: colors.coral, textAlign: 'center' }}>{loadError}</Body>
              <View style={{ height: space.lg }} />
              <Button label="Try again" onPress={load} />
            </>
          ) : (
            <>
              <ActivityIndicator size="large" color={colors.mint} />
              <BodyEm style={{ marginTop: space.lg, textAlign: 'center' }}>
                {reading ? 'Reading your statement…' : 'Sorting transactions into categories…'}
              </BodyEm>
              <Caption style={{ marginTop: space.sm, color: colors.textSecondary, textAlign: 'center' }}>
                {reading
                  ? 'Scanned statements take a little longer.'
                  : `${imp?.classifiedRows ?? 0} of ${imp?.totalRows ?? 0} done. Long statements can take a minute.`}
              </Caption>
            </>
          )}
          <View style={{ height: space.xl }} />
          <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  if (imp.status !== 'review') {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.center}>
          <Title>{imp.status === 'failed' ? 'Could not read it' : imp.status === 'imported' ? 'Already imported' : 'Discarded'}</Title>
          {imp.error ? <Body style={{ marginTop: space.md, color: colors.textSecondary, textAlign: 'center' }}>{imp.error}</Body> : null}
          <View style={{ height: space.xl }} />
          <Button label="Upload another statement" onPress={() => navigation.replace('ImportStatement')} />
          <View style={{ height: space.md }} />
          <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  // ---------- Review ----------

  const header = (
    <View>
      <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
      <Title style={{ marginTop: space.md }}>Review statement</Title>
      <Caption style={{ marginTop: space.xs, color: colors.textSecondary }}>{imp.fileName}</Caption>

      <Card style={{ marginTop: space.lg }}>
        <BodyEm>
          {rows.length} transactions found
        </BodyEm>
        <Caption style={{ marginTop: space.xs, color: colors.textSecondary }}>
          {counts.auto} sorted automatically · {counts.review} need you
          {counts.duplicates ? ` · ${counts.duplicates} look already imported` : ''}
        </Caption>
        <Caption style={{ marginTop: space.xs, color: colors.textMuted }}>
          You are asked about rows below {Math.round(imp.threshold * 100)}% confidence.
        </Caption>
        {imp.warnings.map((w) => (
          <Caption key={w} style={{ marginTop: space.sm, color: colors.amber }}>
            {w}
          </Caption>
        ))}
      </Card>

      <View style={[styles.chips, { marginTop: space.lg, marginBottom: space.md }]}>
        <Chip label={`Needs review (${counts.review})`} active={filter === 'review'} tone="mint" onPress={() => setFilter('review')} />
        <Chip label={`All (${rows.length})`} active={filter === 'all'} tone="mint" onPress={() => setFilter('all')} />
        {counts.duplicates ? (
          <Chip label={`Duplicates (${counts.duplicates})`} active={filter === 'duplicates'} tone="mint" onPress={() => setFilter('duplicates')} />
        ) : null}
      </View>
      {visible.length === 0 ? (
        <Caption style={{ color: colors.textSecondary, marginBottom: space.lg }}>
          {filter === 'review' ? 'Nothing needs your attention. Check "All" if you want to look anyway.' : 'No rows here.'}
        </Caption>
      ) : null}
    </View>
  );

  const renderRow = ({ item: row }: { item: StatementRow }) => {
    const d = decisions[row.id] ?? { include: true, categoryId: row.suggestedCategoryId, type: row.type };
    const open = expanded === row.id;
    const name = catName(d.categoryId);
    const changed = d.categoryId !== row.suggestedCategoryId;
    return (
      <Pressable onPress={() => setExpanded(open ? null : row.id)} style={[styles.row, !d.include && styles.rowSkipped]}>
        <View style={styles.rowTop}>
          <Caption style={{ color: colors.textSecondary }}>{shortDate(row.date)}</Caption>
          <BodyEm style={{ color: d.type === 'income' ? colors.mint : colors.text }}>
            {d.type === 'income' ? '+' : '−'}
            {money(row.amount, imp.currency)}
          </BodyEm>
        </View>
        <Body style={{ marginTop: space.xs }} >{row.merchant || row.description}</Body>
        {row.merchant ? (
          <Caption style={{ color: colors.textMuted, marginTop: 2 }} >
            {row.description}
          </Caption>
        ) : null}
        <View style={styles.rowBottom}>
          <View style={[styles.pill, { borderColor: name ? colors.borderStrong : colors.amber }]}>
            <Caption style={{ color: name ? colors.text : colors.amber }}>{name ?? 'Pick a category'}</Caption>
          </View>
          <Caption style={{ color: colors.textMuted }}>{changed ? 'Changed by you' : sourceLabel(row)}</Caption>
        </View>
        {row.duplicateKind ? (
          <Caption style={{ marginTop: space.sm, color: colors.amber }}>
            {row.duplicateKind === 'exact'
              ? 'Already imported. Skipped unless you include it.'
              : 'Looks like a transaction you already have.'}
          </Caption>
        ) : null}
        {row.balanceOk === false ? (
          <Caption style={{ marginTop: space.sm, color: colors.amber }}>The running balance did not add up here. Check the amount.</Caption>
        ) : null}
        {!d.include ? <Caption style={{ marginTop: space.sm, color: colors.coral }}>Skipped</Caption> : null}

        {open ? (
          <View style={{ marginTop: space.md }}>
            <View style={styles.chips}>
              <Chip label={d.include ? 'Skip this row' : 'Include this row'} tone={d.include ? 'coral' : 'mint'} active onPress={() => setDecision(row.id, { include: !d.include })} />
              <Chip label="Money out" active={d.type === 'expense'} onPress={() => setDecision(row.id, { type: 'expense' })} />
              <Chip label="Money in" active={d.type === 'income'} tone="mint" onPress={() => setDecision(row.id, { type: 'income' })} />
            </View>
            <Micro style={{ marginTop: space.md, marginBottom: space.sm }}>Category</Micro>
            <View style={styles.chips}>
              {categories.map((c) => (
                <Chip
                  key={c.id}
                  label={categoryLabel(c, categories)}
                  active={d.categoryId === c.id}
                  tone="mint"
                  onPress={() => {
                    setDecision(row.id, { categoryId: c.id, include: true });
                    setExpanded(null);
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <FlatList
        data={visible}
        keyExtractor={(r) => r.id}
        renderItem={renderRow}
        ListHeaderComponent={header}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        keyboardShouldPersistTaps="handled"
      />
      <View style={styles.footer}>
        <Button
          label={`Import ${counts.included} transaction${counts.included === 1 ? '' : 's'}`}
          onPress={onCommit}
          loading={committing}
          disabled={counts.included === 0}
        />
        <View style={{ height: space.sm }} />
        <Button label="Discard statement" variant="ghost" onPress={onDiscard} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
  },
  rowSkipped: { opacity: 0.55 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md, gap: space.sm },
  pill: { borderWidth: 1, borderRadius: radius.full, paddingHorizontal: space.md, paddingVertical: space.xs, flexShrink: 1 },
  footer: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bgElevated,
  },
});
