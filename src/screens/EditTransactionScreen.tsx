import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Button, Caption } from '../components/ui';
import {
  TransactionForm,
  emptyTransactionForm,
  validateTransactionForm,
  type TransactionFormValue,
} from '../components/TransactionForm';
import {
  deleteTransaction,
  getTransaction,
  listAccounts,
  listCategories,
  parseTags,
  tagsToText,
  updateTransaction,
  type Account,
  type Category,
} from '../api/finance';
import { errorMessage } from '../api/client';
import { normalizeAmount, toYmd } from '../utils/format';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'EditTransaction'>;

export function EditTransactionScreen({ navigation, route }: Props) {
  const { transactionId } = route.params;
  const [form, setForm] = useState<TransactionFormValue>(() => emptyTransactionForm(''));
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        setLoading(true);
        try {
          const [{ transaction: t }, { categories: cats }, { accounts: accs }] = await Promise.all([
            getTransaction(transactionId),
            listCategories(),
            listAccounts(),
          ]);
          if (cancelled) return;
          setCategories(cats || []);
          setAccounts(accs || []);
          setForm({
            type: t.type,
            amount: String(t.amount ?? ''),
            description: t.description || '',
            merchant: t.merchant || '',
            date: toYmd(t.date),
            // Keep "no category" as-is instead of silently picking the first one.
            categoryId: t.categoryId || undefined,
            accountId: t.accountId || undefined,
            notes: t.notes || '',
            tags: tagsToText(t.tags),
            isPending: Boolean(t.isPending),
            isRecurring: Boolean(t.isRecurring),
          });
        } catch (e) {
          Alert.alert('Error', errorMessage(e, 'Could not load transaction'), [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [transactionId, navigation])
  );

  const onSave = async () => {
    const amt = normalizeAmount(form.amount);
    const problem = validateTransactionForm(form, amt);
    if (problem || !amt) {
      if (problem) Alert.alert(problem.title, problem.message);
      return;
    }
    setSaving(true);
    try {
      const tags = parseTags(form.tags);
      await updateTransaction(transactionId, {
        amount: amt,
        type: form.type,
        description: form.description.trim(),
        date: form.date,
        merchant: form.merchant.trim() || null,
        categoryId: form.categoryId || null,
        accountId: form.accountId || null,
        notes: form.notes.trim() || null,
        tags: tags.length ? tags : null,
        isPending: form.isPending,
        isRecurring: form.isRecurring,
      });
      Alert.alert('Saved', 'Transaction updated.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Save failed', errorMessage(e, 'Could not save'));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    Alert.alert('Delete transaction?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await deleteTransaction(transactionId);
            navigation.goBack();
          } catch (e) {
            Alert.alert('Delete failed', errorMessage(e, 'Could not delete'));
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
        <Title style={{ marginTop: space.md }}>Edit</Title>
        <Body style={styles.sub}>Fix amount, date, or details.</Body>

        {loading ? (
          <Caption style={{ marginTop: space.xl }}>Loading…</Caption>
        ) : (
          <>
            <TransactionForm
              value={form}
              onChange={setForm}
              categories={categories}
              accounts={accounts}
            />
            <Button label="Save changes" onPress={onSave} loading={saving} />
            <View style={{ height: space.md }} />
            <Button label="Delete" variant="danger" onPress={onDelete} disabled={saving} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { color: colors.textSecondary, marginTop: space.sm, marginBottom: space.lg },
});
