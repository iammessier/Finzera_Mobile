import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Input, Button, Chip, Caption } from '../components/ui';
import {
  deleteTransaction,
  getTransaction,
  listCategories,
  updateTransaction,
  type Category,
} from '../api/finance';
import { ApiError } from '../api/client';
import { normalizeAmount, toYmd } from '../utils/format';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'EditTransaction'>;

export function EditTransactionScreen({ navigation, route }: Props) {
  const { transactionId } = route.params;
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        setLoading(true);
        try {
          const [{ transaction: t }, { categories: cats }] = await Promise.all([
            getTransaction(transactionId),
            listCategories(),
          ]);
          if (cancelled) return;
          setType(t.type);
          setAmount(String(t.amount ?? ''));
          setDescription(t.description || '');
          setMerchant(t.merchant || '');
          setDate(toYmd(t.date));
          setCategories(cats || []);
          setCategoryId(t.categoryId || cats?.[0]?.id);
        } catch (e) {
          const msg = e instanceof ApiError ? e.message : 'Could not load transaction';
          Alert.alert('Error', msg, [{ text: 'OK', onPress: () => navigation.goBack() }]);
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
    const amt = normalizeAmount(amount);
    if (!amt) {
      Alert.alert('Amount', 'Enter a valid amount like 12.50');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Description', 'Say what this was for.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      Alert.alert('Date', 'Use YYYY-MM-DD');
      return;
    }
    setSaving(true);
    try {
      await updateTransaction(transactionId, {
        amount: amt,
        type,
        description: description.trim(),
        date,
        merchant: merchant.trim() || null,
        categoryId: categoryId || null,
      });
      Alert.alert('Saved', 'Transaction updated.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not save';
      Alert.alert('Save failed', msg);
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
            const msg = e instanceof ApiError ? e.message : 'Could not delete';
            Alert.alert('Delete failed', msg);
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
            <View style={styles.chips}>
              <Chip
                label="Spend"
                active={type === 'expense'}
                tone="coral"
                onPress={() => setType('expense')}
              />
              <Chip
                label="Income"
                active={type === 'income'}
                tone="mint"
                onPress={() => setType('income')}
              />
            </View>
            <Input
              label="Amount"
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />
            <Input
              label="What for?"
              value={description}
              onChangeText={setDescription}
              placeholder="Coffee, rent, paycheck…"
            />
            <Input
              label="Merchant (optional)"
              value={merchant}
              onChangeText={setMerchant}
              placeholder="Spotify"
            />
            <Input
              label="Date"
              value={date}
              onChangeText={setDate}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
            />
            {categories.length > 0 ? (
              <View style={{ marginBottom: space.lg }}>
                <Caption style={{ marginBottom: space.sm }}>Category</Caption>
                <View style={styles.chips}>
                  {categories.slice(0, 12).map((c) => (
                    <Chip
                      key={c.id}
                      label={c.name}
                      active={categoryId === c.id}
                      onPress={() => setCategoryId(c.id)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.xl },
});
