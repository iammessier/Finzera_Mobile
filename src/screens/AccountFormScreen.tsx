import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Input, Button, Chip, Caption, LoadingBlock } from '../components/ui';
import {
  ACCOUNT_TYPES,
  createAccount,
  deleteAccount,
  getAccount,
  updateAccount,
  type AccountType,
} from '../api/finance';
import { errorMessage } from '../api/client';
import { normalizeAmount } from '../utils/format';
import { useSettings, CURRENCIES } from '../settings/SettingsContext';
import { colors, space } from '../theme';
import { ACCOUNT_TYPE_LABEL } from './AccountsScreen';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'AccountForm'>;

/** The backend accepts only non-negative balances with up to 2 decimals. */
function normalizeBalance(raw: string): string | null {
  if (!raw.trim()) return '0.00';
  if (raw.includes('-')) return null;
  return normalizeAmount(raw);
}

export function AccountFormScreen({ navigation, route }: Props) {
  const accountId = route.params?.accountId;
  const { currency: defaultCurrency } = useSettings();
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('checking');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [balance, setBalance] = useState('');
  // Balance as loaded, so an untouched (possibly negative) balance isn't re-sent.
  const [loadedBalance, setLoadedBalance] = useState<string | null>(null);
  const [institution, setInstitution] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [loading, setLoading] = useState(Boolean(accountId));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!accountId) return;
    getAccount(accountId)
      .then(({ account: a }) => {
        setName(a.name);
        setType((a.type as AccountType) || 'other');
        setCurrency(a.currency);
        setBalance(String(a.balance ?? ''));
        setLoadedBalance(String(a.balance ?? ''));
        setInstitution(a.institution || '');
        setLastFour(a.lastFourDigits || '');
      })
      .catch((e) =>
        Alert.alert('Error', errorMessage(e, 'Could not load account'), [
          { text: 'OK', onPress: () => navigation.goBack() },
        ])
      )
      .finally(() => setLoading(false));
  }, [accountId, navigation]);

  const onSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name', 'Give the account a name.');
      return;
    }
    const balanceChanged = loadedBalance === null || balance.trim() !== loadedBalance;
    const bal = balanceChanged ? normalizeBalance(balance) : loadedBalance;
    if (bal === null) {
      Alert.alert('Balance', "Enter a number like 2500. Negative balances aren't supported yet.");
      return;
    }
    if (lastFour && !/^\d{4}$/.test(lastFour)) {
      Alert.alert('Last 4 digits', 'Use exactly 4 digits, or leave it empty.');
      return;
    }
    setSaving(true);
    try {
      if (accountId) {
        await updateAccount(accountId, {
          name: name.trim(),
          type,
          currency,
          // The backend rejects negative balances, and spending from an account
          // with no opening balance makes it negative: only send it when edited.
          ...(balanceChanged ? { balance: bal } : {}),
          institution: institution.trim() || null,
          lastFourDigits: lastFour || null,
        });
      } else {
        await createAccount({
          name: name.trim(),
          type,
          currency,
          balance: bal,
          institution: institution.trim() || undefined,
          lastFourDigits: lastFour || undefined,
        });
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Save failed', errorMessage(e, 'Could not save account'));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!accountId) return;
    Alert.alert('Delete account?', 'Accounts that still have transactions cannot be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteAccount(accountId);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Delete failed', errorMessage(e, 'Could not delete account'));
            setSaving(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md, marginBottom: space.lg }}>
          {accountId ? 'Edit account' : 'New account'}
        </Title>
        {loading ? (
          <LoadingBlock />
        ) : (
          <>
            <Input label="Name" value={name} onChangeText={setName} placeholder="HDFC Savings" />
            <Caption style={{ marginBottom: space.sm }}>Type</Caption>
            <View style={styles.chips}>
              {ACCOUNT_TYPES.map((t) => (
                <Chip
                  key={t}
                  label={ACCOUNT_TYPE_LABEL[t]}
                  active={type === t}
                  onPress={() => setType(t)}
                />
              ))}
            </View>
            <Caption style={{ marginBottom: space.sm }}>Currency</Caption>
            <View style={styles.chips}>
              {(CURRENCIES as readonly string[]).includes(currency) ? null : (
                <Chip label={currency} active />
              )}
              {CURRENCIES.map((c) => (
                <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />
              ))}
            </View>
            <Input
              label={accountId ? 'Balance' : 'Opening balance'}
              value={balance}
              onChangeText={setBalance}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <Input
              label="Bank or provider (optional)"
              value={institution}
              onChangeText={setInstitution}
              placeholder="HDFC"
            />
            <Input
              label="Last 4 digits (optional)"
              value={lastFour}
              onChangeText={(t) => setLastFour(t.replace(/\D/g, '').slice(0, 4))}
              placeholder="1234"
              keyboardType="number-pad"
            />
            <Button label="Save" onPress={onSave} loading={saving} />
            {accountId ? (
              <>
                <View style={{ height: space.md }} />
                <Button label="Delete" variant="danger" onPress={onDelete} disabled={saving} />
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.xl },
});
