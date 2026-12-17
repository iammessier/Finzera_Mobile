import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import {
  Title,
  Body,
  Caption,
  Input,
  Button,
  Card,
  Micro,
  Chip,
} from '../components/ui';
import {
  ensureDefaultAccount,
  importCsv,
  listAccounts,
  type Account,
  type CsvImportResult,
} from '../api/finance';
import { ApiError } from '../api/client';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportCsv'>;

const SAMPLE = `date,amount,type,description,merchant,category
2026-12-01,12.50,expense,Coffee,Starbucks,Food & Dining
2026-12-02,2500.00,income,December salary,,Salary
2026-12-03,45.00,expense,Uber to office,Uber,Transportation`;

export function ImportCsvScreen({ navigation }: Props) {
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const { accounts: list } = await listAccounts();
          setAccounts(list || []);
          if (list?.length) setAccountId((prev) => prev ?? list[0].id);
        } catch {
          // ignore
        }
      })();
    }, [])
  );

  const previewLines = useMemo(() => {
    const lines = csv.trim().split(/\r?\n/).filter(Boolean);
    return {
      rows: Math.max(0, lines.length - 1),
      header: lines[0] || '',
    };
  }, [csv]);

  const pickFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'text/plain', 'application/vnd.ms-excel', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const name = asset.name || 'transactions.csv';
      if (!/\.(csv|txt)$/i.test(name) && asset.mimeType && !/csv|text|plain/i.test(asset.mimeType)) {
        Alert.alert('CSV only', 'Pick a .csv (or .txt) file for now.');
        return;
      }
      const file = new File(asset.uri);
      const text = await file.text();
      setCsv(text);
      setFileName(name);
      setResult(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not open file';
      Alert.alert('Pick failed', msg);
    }
  };

  const loadSample = () => {
    setCsv(SAMPLE);
    setFileName('sample.csv');
    setResult(null);
  };

  const onImport = async () => {
    if (!csv.trim()) {
      Alert.alert('No CSV', 'Pick a file or paste CSV first.');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      let targetAccount = accountId;
      if (!targetAccount) {
        const account = await ensureDefaultAccount();
        targetAccount = account.id;
        setAccountId(account.id);
        setAccounts((prev) => (prev.some((a) => a.id === account.id) ? prev : [...prev, account]));
      }
      const res = await importCsv({
        csv,
        accountId: targetAccount,
        currency: 'USD',
        skipIfUnchanged: true,
      });
      setResult(res);
      if (res.skipped) {
        Alert.alert('Already imported', 'This exact CSV was imported before (idempotent skip).');
      } else if (res.imported > 0) {
        Alert.alert(
          'Import done',
          `Imported ${res.imported} row(s)${res.failed ? `, ${res.failed} failed` : ''}.`
        );
      } else {
        Alert.alert(
          'Nothing imported',
          res.failed
            ? `${res.failed} row error(s). Check details below.`
            : 'No rows were imported.'
        );
      }
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Import failed';
      Alert.alert('Import failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Import CSV</Title>
        <Body style={styles.sub}>
          Required columns: date, amount, type, description. Optional: merchant, category, currency.
        </Body>

        <Card style={{ marginBottom: space.lg }}>
          <Micro>Format</Micro>
          <Caption style={styles.mono}>
            date,amount,type,description,merchant,category{'\n'}
            2026-12-01,12.50,expense,Coffee,Starbucks,Food & Dining
          </Caption>
          <Caption style={{ marginTop: space.sm, color: colors.textSecondary }}>
            date = YYYY-MM-DD · type = income|expense · category must match seeded names (e.g. Food &
            Dining, Transportation, Salary)
          </Caption>
        </Card>

        <View style={styles.rowBtns}>
          <View style={{ flex: 1 }}>
            <Button label="Pick CSV file" onPress={pickFile} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Load sample" variant="secondary" onPress={loadSample} />
          </View>
        </View>

        {fileName ? (
          <Caption style={{ marginTop: space.md, color: colors.mint }}>
            {fileName}
            {previewLines.rows > 0 ? ` · ${previewLines.rows} data row(s)` : ''}
          </Caption>
        ) : null}

        {accounts.length > 0 ? (
          <View style={{ marginTop: space.lg }}>
            <Caption style={{ marginBottom: space.sm }}>Account</Caption>
            <View style={styles.chips}>
              {accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  active={accountId === a.id}
                  onPress={() => setAccountId(a.id)}
                />
              ))}
            </View>
          </View>
        ) : (
          <Caption style={{ marginTop: space.md, color: colors.textSecondary }}>
            No account yet — import will create Cash automatically.
          </Caption>
        )}

        <View style={{ height: space.lg }} />
        <Input
          label="CSV (paste or from file)"
          value={csv}
          onChangeText={(t) => {
            setCsv(t);
            setResult(null);
            if (!fileName) setFileName('pasted.csv');
          }}
          multiline
          placeholder="Paste CSV here…"
          style={{ minHeight: 160, textAlignVertical: 'top', paddingTop: 14 }}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Button label="Upload & import" onPress={onImport} loading={loading} />

        {result ? (
          <Card style={{ marginTop: space.xl }}>
            <Micro>Result</Micro>
            <Body style={{ marginTop: space.sm }}>
              {result.skipped
                ? 'Skipped (duplicate file hash)'
                : `Imported ${result.imported} · failed ${result.failed}`}
            </Body>
            {result.errors?.length ? (
              <>
                <Micro style={{ marginTop: space.lg }}>Errors</Micro>
                {result.errors.slice(0, 12).map((err, i) => (
                  <Caption key={`${err.row}-${i}`} style={{ marginTop: space.xs, color: colors.coral }}>
                    Row {err.row}: {err.message}
                  </Caption>
                ))}
                {result.errors.length > 12 ? (
                  <Caption style={{ marginTop: space.sm }}>
                    +{result.errors.length - 12} more
                  </Caption>
                ) : null}
              </>
            ) : null}
            {result.imported > 0 ? (
              <View style={{ marginTop: space.lg }}>
                <Button
                  label="View activity"
                  variant="secondary"
                  onPress={() => navigation.navigate('MainTabs', { screen: 'Activity' })}
                />
              </View>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { color: colors.textSecondary, marginTop: space.sm, marginBottom: space.lg },
  mono: {
    marginTop: space.sm,
    color: colors.textSecondary,
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 18,
  },
  rowBtns: { flexDirection: 'row', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
