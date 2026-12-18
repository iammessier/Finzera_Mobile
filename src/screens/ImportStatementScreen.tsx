import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { Title, Body, Caption, Input, Button, Card, Micro, Chip } from '../components/ui';
import { listAccounts, type Account } from '../api/finance';
import {
  getStatementConfig,
  listStatementImports,
  uploadStatement,
  type PickedFile,
  type StatementImport,
} from '../api/statements';
import { ApiError } from '../api/client';
import { useSettings } from '../settings/SettingsContext';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportStatement'>;

const THRESHOLDS = [0.7, 0.8, 0.9];

const STATUS_LABEL: Record<StatementImport['status'], string> = {
  processing: 'Reading…',
  review: 'Waiting for review',
  importing: 'Importing…',
  imported: 'Imported',
  discarded: 'Discarded',
  failed: 'Failed',
};

export function ImportStatementScreen({ navigation }: Props) {
  const { currency } = useSettings();
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | undefined>();
  const [threshold, setThreshold] = useState(0.8);
  const [password, setPassword] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [recent, setRecent] = useState<StatementImport[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [acc, cfg, imports] = await Promise.all([listAccounts(), getStatementConfig(), listStatementImports()]);
          setAccounts(acc.accounts || []);
          if (acc.accounts?.length) setAccountId((prev) => prev ?? acc.accounts[0].id);
          setThreshold((prev) => (THRESHOLDS.includes(cfg.reviewThreshold) ? cfg.reviewThreshold : prev));
          setRecent(imports.imports || []);
        } catch {
          // The screen still works without these.
        }
      })();
    }, [])
  );

  const pickFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          'text/comma-separated-values',
          'image/jpeg',
          'image/png',
          '*/*',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      setPicked({ uri: a.uri, name: a.name || 'statement', mimeType: a.mimeType, file: a.file });
      setNeedsPassword(false);
      setPassword('');
      setPasswordError(undefined);
    } catch (e) {
      Alert.alert('Could not open file', e instanceof Error ? e.message : 'Try another file.');
    }
  };

  const onUpload = async () => {
    if (!picked) {
      Alert.alert('No file', 'Pick your bank statement first.');
      return;
    }
    setUploading(true);
    setPasswordError(undefined);
    try {
      const account = accounts.find((a) => a.id === accountId);
      const res = await uploadStatement(picked, {
        password: needsPassword ? password : undefined,
        accountId,
        currency: account?.currency || currency,
        threshold,
      });
      setPicked(null);
      setPassword('');
      setNeedsPassword(false);
      navigation.replace('StatementReview', { importId: res.import.id });
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'PASSWORD_REQUIRED' || e.code === 'PASSWORD_INCORRECT')) {
        setNeedsPassword(true);
        if (e.code === 'PASSWORD_INCORRECT') setPasswordError('That password did not open the file.');
      } else {
        // Show the real reason (e.g. "Network request failed"), not only a generic line.
        const reason = e instanceof ApiError ? e.message : e instanceof Error && e.message ? e.message : 'Unknown error';
        Alert.alert('Upload failed', `Could not upload the statement: ${reason}`);
      }
    } finally {
      setUploading(false);
    }
  };

  const openRecent = (imp: StatementImport) => {
    if (imp.status === 'processing' || imp.status === 'review') {
      navigation.navigate('StatementReview', { importId: imp.id });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Import bank statement</Title>
        <Body style={styles.sub}>
          Upload the statement your bank gives you: PDF (password protected or scanned is fine), Excel, CSV,
          or a photo. We read the transactions, sort them into categories, and ask you only about the ones
          we are not sure of.
        </Body>

        <Button label={picked ? 'Pick a different file' : 'Pick statement file'} onPress={pickFile} variant={picked ? 'secondary' : 'primary'} />
        {picked ? (
          <Caption style={{ marginTop: space.md, color: colors.mint }}>{picked.name}</Caption>
        ) : null}

        {needsPassword ? (
          <View style={{ marginTop: space.lg }}>
            <Input
              label="This PDF is password protected"
              value={password}
              onChangeText={setPassword}
              placeholder="Statement password"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              error={passwordError}
            />
            <Caption style={{ color: colors.textSecondary }}>
              Banks often use your date of birth or part of your customer ID. The password is only used to
              open the file and is not saved.
            </Caption>
          </View>
        ) : null}

        {accounts.length > 0 ? (
          <View style={{ marginTop: space.lg }}>
            <Caption style={{ marginBottom: space.sm }}>Account these transactions belong to</Caption>
            <View style={styles.chips}>
              {accounts.map((a) => (
                <Chip key={a.id} label={a.name} active={accountId === a.id} onPress={() => setAccountId(a.id)} />
              ))}
            </View>
          </View>
        ) : null}

        <View style={{ marginTop: space.lg }}>
          <Caption style={{ marginBottom: space.sm }}>Ask me to check categories when confidence is below</Caption>
          <View style={styles.chips}>
            {THRESHOLDS.map((t) => (
              <Chip key={t} label={`${Math.round(t * 100)}%`} active={threshold === t} tone="mint" onPress={() => setThreshold(t)} />
            ))}
          </View>
        </View>

        <View style={{ height: space.xl }} />
        <Button label={needsPassword ? 'Unlock and read' : 'Read statement'} onPress={onUpload} loading={uploading} disabled={!picked} />

        <Card style={{ marginTop: space.xl }}>
          <Micro>Privacy</Micro>
          <Caption style={{ marginTop: space.sm, color: colors.textSecondary }}>
            The file is read in memory and never stored. The rows waiting for your review are deleted as soon
            as you import or discard them.
          </Caption>
        </Card>

        {recent.length > 0 ? (
          <Card style={{ marginTop: space.lg }}>
            <Micro>Recent statements</Micro>
            {recent.slice(0, 6).map((imp) => (
              <View key={imp.id} style={styles.recentRow}>
                <View style={{ flex: 1 }}>
                  <Caption style={{ color: colors.text }} >{imp.fileName}</Caption>
                  <Caption style={{ color: imp.status === 'failed' ? colors.coral : colors.textSecondary }}>
                    {STATUS_LABEL[imp.status]}
                    {imp.status === 'imported' ? ` · ${imp.importedRows} transactions` : ''}
                    {imp.status === 'failed' && imp.error ? ` · ${imp.error}` : ''}
                  </Caption>
                </View>
                {imp.status === 'review' || imp.status === 'processing' ? (
                  <Chip label="Open" tone="mint" active onPress={() => openRecent(imp)} />
                ) : null}
              </View>
            ))}
          </Card>
        ) : null}

        <View style={{ height: space.lg }} />
        <Button label="Import a strict-format CSV instead" variant="ghost" onPress={() => navigation.navigate('ImportCsv')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { color: colors.textSecondary, marginTop: space.sm, marginBottom: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  recentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
});
