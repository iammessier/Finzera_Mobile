import React, { useCallback, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Title,
  Body,
  Input,
  Button,
  Chip,
  Caption,
} from '../components/ui';
import {
  createTransaction,
  ensureDefaultAccount,
  listCategories,
  type Category,
} from '../api/finance';
import { ApiError } from '../api/client';
import { normalizeAmount, todayYmd } from '../utils/format';
import { colors, space } from '../theme';

export function AddScreen() {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState(todayYmd());
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const { categories: cats } = await listCategories();
          setCategories(cats || []);
          setCategoryId((prev) => prev ?? cats?.[0]?.id);
        } catch {
          // ignore
        }
      })();
    }, [])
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
    setLoading(true);
    try {
      const account = await ensureDefaultAccount();
      await createTransaction({
        amount: amt,
        type,
        description: description.trim(),
        date,
        merchant: merchant.trim() || undefined,
        accountId: account.id,
        categoryId,
      });
      setAmount('');
      setDescription('');
      setMerchant('');
      setDate(todayYmd());
      Alert.alert('Saved', 'Transaction added.');
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not save';
      Alert.alert('Save failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Title>Add</Title>
        <Body style={styles.sub}>Log a spend or paycheck in seconds.</Body>
        <View style={styles.chips}>
          <Chip label="Spend" active={type === 'expense'} tone="coral" onPress={() => setType('expense')} />
          <Chip label="Income" active={type === 'income'} tone="mint" onPress={() => setType('income')} />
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
        <Input label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />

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

        <Button label="Save" onPress={onSave} loading={loading} />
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
