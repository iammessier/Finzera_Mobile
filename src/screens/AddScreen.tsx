import React, { useCallback, useState } from 'react';
import { StyleSheet, Alert, ScrollView } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Button } from '../components/ui';
import {
  TransactionForm,
  emptyTransactionForm,
  validateTransactionForm,
  type TransactionFormValue,
} from '../components/TransactionForm';
import {
  createTransaction,
  ensureDefaultAccount,
  listAccounts,
  listCategories,
  parseTags,
  type Account,
  type Category,
} from '../api/finance';
import { errorMessage } from '../api/client';
import { useSettings } from '../settings/SettingsContext';
import { normalizeAmount, todayYmd } from '../utils/format';
import { colors, space } from '../theme';

export function AddScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { currency } = useSettings();
  const [form, setForm] = useState<TransactionFormValue>(() => emptyTransactionForm(todayYmd()));
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [{ categories: cats }, { accounts: accs }] = await Promise.all([
            listCategories(),
            listAccounts(),
          ]);
          setCategories(cats || []);
          setAccounts(accs || []);
          setForm((prev) => ({
            ...prev,
            accountId:
              prev.accountId && accs.some((a) => a.id === prev.accountId)
                ? prev.accountId
                : accs[0]?.id,
          }));
        } catch {
          // ignore; the form still works with the default account
        }
      })();
    }, [])
  );

  const onSave = async () => {
    const amt = normalizeAmount(form.amount);
    const problem = validateTransactionForm(form, amt);
    if (problem || !amt) {
      if (problem) Alert.alert(problem.title, problem.message);
      return;
    }
    setLoading(true);
    try {
      const accountId = form.accountId ?? (await ensureDefaultAccount()).id;
      const account = accounts.find((a) => a.id === accountId);
      const tags = parseTags(form.tags);
      await createTransaction({
        amount: amt,
        currency: account?.currency || currency,
        type: form.type,
        description: form.description.trim(),
        date: form.date,
        merchant: form.merchant.trim() || undefined,
        accountId,
        categoryId: form.categoryId,
        notes: form.notes.trim() || undefined,
        tags: tags.length ? tags : undefined,
        isPending: form.isPending,
        isRecurring: form.isRecurring,
      });
      setForm({ ...emptyTransactionForm(todayYmd()), type: form.type, accountId });
      Alert.alert('Saved', 'Transaction added.');
    } catch (e) {
      Alert.alert('Save failed', errorMessage(e, 'Could not save'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>Add</Title>
        <Body style={styles.sub}>Log a spend or paycheck in seconds.</Body>
        <TransactionForm
          value={form}
          onChange={setForm}
          categories={categories}
          accounts={accounts}
        />
        <Button label="Save" onPress={onSave} loading={loading} />
        <Button
          label="Have a bank statement? Import it"
          variant="ghost"
          onPress={() => navigation.navigate('ImportStatement')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { color: colors.textSecondary, marginTop: space.sm, marginBottom: space.lg },
});
