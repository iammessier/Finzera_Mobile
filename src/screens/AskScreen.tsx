import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, Pressable } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Input, Button, Card, Chip, Micro } from '../components/ui';
import { DataTable } from '../components/DataTable';
import { askNl2sql, toRows, type QuotaInfo } from '../api/nl2sql';
import { getPlan } from '../api/billing';
import { ApiError } from '../api/client';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

const SUGGESTIONS = [
  'How much did I spend this month?',
  'Top categories last 30 days',
  'Show my largest expenses',
];

type Blocked = { title: string; message: string; upgrade: boolean } | null;

export function AskScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [sql, setSql] = useState<string | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null);
  const [rawData, setRawData] = useState<string | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [cached, setCached] = useState(false);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [blocked, setBlocked] = useState<Blocked>(null);

  // Show the daily limit before the first question; "used" arrives with each answer.
  const [planLoaded, setPlanLoaded] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (planLoaded) return;
      getPlan()
        .then((p) =>
          setQuota((prev) =>
            prev && prev.plan === p.plan
              ? prev
              : { plan: p.plan, used: prev?.used ?? 0, limit: p.limits.nl2sqlQueriesPerDay }
          )
        )
        .then(() => setPlanLoaded(true))
        .catch(() => undefined);
    }, [planLoaded])
  );

  const run = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      Alert.alert('Ask something', 'Try a spend or income question.');
      return;
    }
    if (trimmed.length > 500) {
      Alert.alert('Too long', 'Keep questions under 500 characters.');
      return;
    }
    setLoading(true);
    setExplanation(null);
    setSql(null);
    setShowSql(false);
    setRows(null);
    setRawData(null);
    setBlocked(null);
    try {
      const res = await askNl2sql(trimmed);
      setExplanation(res.explanation || (res.success ? 'Done.' : 'No answer.'));
      setSql(res.sql || null);
      setHints(res.suggestions || []);
      setCached(Boolean(res.metadata?.cacheHit));
      if (res.metadata?.quota) setQuota(res.metadata.quota);
      const parsed = toRows(res.data);
      if (parsed) setRows(parsed);
      else if (res.data != null) {
        try {
          setRawData(JSON.stringify(res.data, null, 2).slice(0, 1200));
        } catch {
          setRawData(String(res.data));
        }
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'QUOTA_EXCEEDED') {
        setBlocked({
          title: "You've used today's questions",
          message: `${e.message} The count resets at midnight UTC.`,
          upgrade: true,
        });
        if (quota?.limit != null) setQuota({ ...quota, used: quota.limit });
      } else if (e instanceof ApiError && e.code === 'AI_DISABLED') {
        setBlocked({ title: 'Ask is off on this plan', message: e.message, upgrade: true });
      } else if (e instanceof ApiError && e.code === 'FEATURE_DISABLED') {
        setBlocked({
          title: 'Ask is switched off',
          message: 'The server has Ask turned off right now. Try again later.',
          upgrade: false,
        });
      } else if (e instanceof ApiError && e.status === 429) {
        setBlocked({
          title: 'Slow down a little',
          message: 'Too many questions in a minute. Wait a moment and try again.',
          upgrade: false,
        });
      } else {
        Alert.alert('Ask failed', e instanceof ApiError ? e.message : 'Ask is unavailable right now');
      }
    } finally {
      setLoading(false);
    }
  };

  const quotaText =
    quota == null
      ? null
      : quota.limit == null
        ? `Unlimited questions on ${quota.plan}`
        : `${Math.min(quota.used, quota.limit)} of ${quota.limit} questions used today`;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headRow}>
          <Title>Ask</Title>
          <Pressable onPress={() => navigation.navigate('AskHistory')} hitSlop={12}>
            <Caption style={{ color: colors.mint }}>History</Caption>
          </Pressable>
        </View>
        <Body style={styles.sub}>Ask about your money in plain English.</Body>
        {quotaText ? <Caption style={{ marginTop: space.xs }}>{quotaText}</Caption> : null}
        <View style={{ height: space.lg }} />
        <Input
          label="Your question"
          value={query}
          onChangeText={setQuery}
          placeholder="How much coffee this week?"
          multiline
          maxLength={500}
          style={{ minHeight: 88, textAlignVertical: 'top', paddingTop: 14 }}
        />
        <Button label="Run" onPress={() => run(query)} loading={loading} />
        <View style={styles.chips}>
          {SUGGESTIONS.map((s) => (
            <Chip
              key={s}
              label={s}
              onPress={() => {
                setQuery(s);
                run(s);
              }}
            />
          ))}
        </View>

        {blocked ? (
          <Card style={{ marginTop: space.xl, borderColor: colors.amber }}>
            <Micro style={{ color: colors.amber }}>{blocked.title}</Micro>
            <Body style={{ marginTop: space.sm }}>{blocked.message}</Body>
            {blocked.upgrade ? (
              <View style={{ marginTop: space.lg }}>
                <Button label="See plans" variant="secondary" onPress={() => navigation.navigate('Plan')} />
              </View>
            ) : null}
          </Card>
        ) : null}

        {explanation ? (
          <Card style={{ marginTop: space.xl }}>
            <Micro>Answer{cached ? ' · from cache' : ''}</Micro>
            <Body style={{ marginTop: space.sm }}>{explanation}</Body>
            {rows ? <DataTable rows={rows} /> : null}
            {rawData ? <Caption style={styles.mono}>{rawData}</Caption> : null}
            {sql ? (
              <Pressable onPress={() => setShowSql((v) => !v)} style={{ marginTop: space.lg }}>
                <Caption style={{ color: colors.mint }}>{showSql ? 'Hide SQL' : 'Show SQL'}</Caption>
              </Pressable>
            ) : null}
            {sql && showSql ? <Caption style={styles.mono}>{sql}</Caption> : null}
          </Card>
        ) : null}

        {hints.length > 0 ? (
          <View style={{ marginTop: space.lg }}>
            <Micro>Try next</Micro>
            <View style={styles.chips}>
              {hints.slice(0, 4).map((h) => (
                <Chip
                  key={h}
                  label={h}
                  onPress={() => {
                    setQuery(h);
                    run(h);
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sub: { color: colors.textSecondary, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  mono: {
    marginTop: space.sm,
    color: colors.textSecondary,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
});
