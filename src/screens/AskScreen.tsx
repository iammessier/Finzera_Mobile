import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Title,
  Body,
  Caption,
  Input,
  Button,
  Card,
  Chip,
  Micro,
} from '../components/ui';
import { askNl2sql } from '../api/finance';
import { ApiError } from '../api/client';
import { colors, space } from '../theme';

const SUGGESTIONS = [
  'How much did I spend this month?',
  'Top categories last 30 days',
  'Show my largest expenses',
];

export function AskScreen() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [sql, setSql] = useState<string | null>(null);
  const [dataPreview, setDataPreview] = useState<string | null>(null);
  const [hints, setHints] = useState<string[]>([]);

  const run = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      Alert.alert('Ask something', 'Try a spend or income question.');
      return;
    }
    setLoading(true);
    setExplanation(null);
    setSql(null);
    setDataPreview(null);
    try {
      const res = await askNl2sql(trimmed);
      setExplanation(res.explanation || (res.success ? 'Done.' : 'No answer.'));
      setSql(res.sql || null);
      setHints(res.suggestions || []);
      if (res.data != null) {
        try {
          setDataPreview(JSON.stringify(res.data, null, 2).slice(0, 1200));
        } catch {
          setDataPreview(String(res.data));
        }
      }
    } catch (e) {
      const msg =
        e instanceof ApiError
          ? e.message
          : 'Ask is unavailable right now';
      Alert.alert('Ask failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>Ask</Title>
        <Body style={styles.sub}>Plain English → your numbers. Soft-launch uses Gemini free tier.</Body>
        <View style={{ height: space.lg }} />
        <Input
          label="Your question"
          value={query}
          onChangeText={setQuery}
          placeholder="How much coffee this week?"
          multiline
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

        {explanation ? (
          <Card style={{ marginTop: space.xl }}>
            <Micro>Answer</Micro>
            <Body style={{ marginTop: space.sm }}>{explanation}</Body>
            {dataPreview ? (
              <>
                <Micro style={{ marginTop: space.lg }}>Data</Micro>
                <Caption style={styles.mono}>{dataPreview}</Caption>
              </>
            ) : null}
            {sql ? (
              <>
                <Micro style={{ marginTop: space.lg }}>SQL</Micro>
                <Caption style={styles.mono}>{sql}</Caption>
              </>
            ) : null}
          </Card>
        ) : null}

        {hints.length > 0 ? (
          <View style={{ marginTop: space.lg }}>
            <Micro>Try next</Micro>
            <View style={styles.chips}>
              {hints.slice(0, 4).map((h) => (
                <Chip key={h} label={h} onPress={() => { setQuery(h); run(h); }} />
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
