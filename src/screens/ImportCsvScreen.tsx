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
  bulkCreateTransactions,
  ensureDefaultAccount,
  importCsv,
  listAccounts,
  listCategories,
  type Account,
  type Category,
  type CsvImportResult,
  type CsvUnmappedRow,
} from '../api/finance';
import { ApiError } from '../api/client';
import { useSettings } from '../settings/SettingsContext';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportCsv'>;

const SAMPLE = `date,amount,type,description,merchant,category
2026-12-01,12.50,expense,Coffee,Starbucks,Tea & Snacks
2026-12-02,2500.00,income,December salary,,Salary
2026-12-03,45.00,expense,Uber to office,Uber,Unknown UPI Label`;

export function ImportCsvScreen({ navigation }: Props) {
  const { currency: defaultCurrency } = useSettings();
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [mappingLoading, setMappingLoading] = useState(false);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [unmapped, setUnmapped] = useState<CsvUnmappedRow[]>([]);
  const [categoryMap, setCategoryMap] = useState<Record<string, string>>({});

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [accRes, catRes] = await Promise.all([listAccounts(), listCategories()]);
          setAccounts(accRes.accounts || []);
          setCategories(catRes.categories || []);
          if (accRes.accounts?.length) setAccountId((prev) => prev ?? accRes.accounts[0].id);
        } catch {
          // ignore
        }
      })();
    }, [])
  );

  const previewLines = useMemo(() => {
    const lines = csv.trim().split(/\r?\n/).filter(Boolean);
    return { rows: Math.max(0, lines.length - 1) };
  }, [csv]);

  const categoryLabel = useCallback(
    (c: Category) => {
      if (!c.parentId) return c.name;
      const parent = categories.find((p) => p.id === c.parentId);
      return parent ? `${parent.name} › ${c.name}` : c.name;
    },
    [categories]
  );

  const unknownLabels = useMemo(() => {
    const set = new Set(unmapped.map((u) => u.categoryName));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [unmapped]);

  const allMapped =
    unknownLabels.length > 0 && unknownLabels.every((label) => Boolean(categoryMap[label]));

  const resetImportState = () => {
    setResult(null);
    setUnmapped([]);
    setCategoryMap({});
  };

  const pickFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: [
          'text/csv',
          'text/comma-separated-values',
          'text/plain',
          'application/vnd.ms-excel',
          '*/*',
        ],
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
      setCsv(await file.text());
      setFileName(name);
      resetImportState();
    } catch (e) {
      Alert.alert('Pick failed', e instanceof Error ? e.message : 'Could not open file');
    }
  };

  const loadSample = () => {
    setCsv(SAMPLE);
    setFileName('sample.csv');
    resetImportState();
  };

  const onImport = async () => {
    if (!csv.trim()) {
      Alert.alert('No CSV', 'Pick a file or paste CSV first.');
      return;
    }
    setLoading(true);
    resetImportState();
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
        currency: accounts.find((a) => a.id === targetAccount)?.currency || defaultCurrency,
        skipIfUnchanged: true,
      });
      setResult(res);
      const pending = res.unmapped || [];
      setUnmapped(pending);

      if (res.skipped) {
        Alert.alert('Already imported', 'This exact CSV was imported before (idempotent skip).');
      } else if (pending.length > 0) {
        Alert.alert(
          'Map categories',
          `Imported ${res.imported}. ${pending.length} row(s) need a category — assign below, then import them.`
        );
      } else if (res.imported > 0) {
        Alert.alert('Import done', `Imported ${res.imported} row(s).`);
      } else {
        Alert.alert(
          'Nothing imported',
          res.errors?.length ? `${res.errors.length} row error(s).` : 'No rows were imported.'
        );
      }
    } catch (e) {
      Alert.alert('Import failed', e instanceof ApiError ? e.message : 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const onImportMapped = async () => {
    if (!allMapped) {
      Alert.alert('Pick categories', 'Assign every unknown CSV label to a category first.');
      return;
    }
    setMappingLoading(true);
    try {
      let targetAccount = accountId;
      if (!targetAccount) {
        const account = await ensureDefaultAccount();
        targetAccount = account.id;
      }

      const transactions = unmapped.map((row) => ({
        amount: row.amount,
        currency:
          row.currency ||
          accounts.find((a) => a.id === (row.accountId || targetAccount))?.currency ||
          defaultCurrency,
        type: row.type,
        description: row.description,
        date: row.date,
        merchant: row.merchant,
        notes: row.notes,
        accountId: row.accountId || targetAccount,
        categoryId: categoryMap[row.categoryName],
      }));

      const bulk = await bulkCreateTransactions(transactions);
      const createdCount = bulk.imported;
      const errCount = bulk.failed;

      setUnmapped([]);
      setCategoryMap({});
      setResult((prev) =>
        prev
          ? {
              ...prev,
              imported: prev.imported + createdCount,
              failed: errCount,
              unmapped: [],
              errors: [
                ...(prev.errors || []),
                ...bulk.errors.map((e) => ({
                  // index points into the rows we sent; report the CSV row number.
                  row: unmapped[e.index]?.row ?? e.index + 1,
                  message: e.message,
                })),
              ],
            }
          : prev
      );

      Alert.alert(
        'Mapped import done',
        `Imported ${createdCount} mapped row(s)${errCount ? `, ${errCount} failed` : ''}.`
      );
    } catch (e) {
      Alert.alert(
        'Import failed',
        e instanceof ApiError ? e.message : 'Could not import mapped rows'
      );
    } finally {
      setMappingLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Import CSV</Title>
        <Body style={styles.sub}>
          Required: date, amount, type, description. Optional: merchant, category. Unknown category
          names can be mapped after upload.
        </Body>

        <Card style={{ marginBottom: space.lg }}>
          <Micro>Format</Micro>
          <Caption style={styles.mono}>
            date,amount,type,description,merchant,category{'\n'}
            2026-12-01,12.50,expense,Coffee,Starbucks,Tea & Snacks
          </Caption>
          <Caption style={{ marginTop: space.sm, color: colors.textSecondary }}>
            Prefer subcategory names. Unknown labels stay pending until you map them.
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
            resetImportState();
            if (!fileName) setFileName('pasted.csv');
          }}
          multiline
          placeholder="Paste CSV here…"
          style={{ minHeight: 160, textAlignVertical: 'top', paddingTop: 14 }}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Button label="Upload & import" onPress={onImport} loading={loading} />

        {unknownLabels.length > 0 ? (
          <Card style={{ marginTop: space.xl }}>
            <Micro>Map unknown categories</Micro>
            <Body style={{ marginTop: space.sm, color: colors.textSecondary }}>
              {unmapped.length} row(s) waiting. Pick a category or subcategory for each CSV label.
            </Body>
            {unknownLabels.map((label) => (
              <View key={label} style={{ marginTop: space.lg }}>
                <Caption style={{ color: colors.amber, marginBottom: space.sm }}>
                  “{label}” → {categoryMap[label] ? 'mapped' : 'pick one'}
                </Caption>
                <View style={styles.chips}>
                  {categories.map((c) => (
                    <Chip
                      key={`${label}-${c.id}`}
                      label={categoryLabel(c)}
                      active={categoryMap[label] === c.id}
                      onPress={() =>
                        setCategoryMap((prev) => ({
                          ...prev,
                          [label]: c.id,
                        }))
                      }
                    />
                  ))}
                </View>
              </View>
            ))}
            <View style={{ marginTop: space.xl }}>
              <Button
                label="Import mapped rows"
                onPress={onImportMapped}
                loading={mappingLoading}
                disabled={!allMapped}
              />
            </View>
          </Card>
        ) : null}

        {result ? (
          <Card style={{ marginTop: space.xl }}>
            <Micro>Result</Micro>
            <Body style={{ marginTop: space.sm }}>
              {result.skipped
                ? 'Skipped (duplicate file hash)'
                : `Imported ${result.imported}${
                    unmapped.length ? ` · pending map ${unmapped.length}` : ''
                  }${result.errors?.length ? ` · errors ${result.errors.length}` : ''}`}
            </Body>
            {result.errors?.length ? (
              <>
                <Micro style={{ marginTop: space.lg }}>Errors</Micro>
                {result.errors.slice(0, 12).map((err, i) => (
                  <Caption key={`${err.row}-${i}`} style={{ marginTop: space.xs, color: colors.coral }}>
                    Row {err.row}: {err.message}
                  </Caption>
                ))}
              </>
            ) : null}
            {result.imported > 0 && unmapped.length === 0 ? (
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
