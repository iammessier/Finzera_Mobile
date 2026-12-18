import React, { useMemo, useState } from 'react';
import { View, StyleSheet, Switch, Pressable } from 'react-native';
import { Input, Chip, Caption, Body } from './ui';
import {
  categoryLabel,
  sortCategoriesAsTree,
  type Account,
  type Category,
} from '../api/finance';
import { colors, space } from '../theme';

export type TransactionFormValue = {
  type: 'expense' | 'income';
  amount: string;
  description: string;
  merchant: string;
  date: string;
  categoryId?: string;
  accountId?: string;
  notes: string;
  /** Comma-separated in the form; split before sending. */
  tags: string;
  isPending: boolean;
  isRecurring: boolean;
};

export function emptyTransactionForm(date: string): TransactionFormValue {
  return {
    type: 'expense',
    amount: '',
    description: '',
    merchant: '',
    date,
    notes: '',
    tags: '',
    isPending: false,
    isRecurring: false,
  };
}

const COLLAPSED_CATEGORIES = 12;

export function TransactionForm({
  value,
  onChange,
  categories,
  accounts,
}: {
  value: TransactionFormValue;
  onChange: (next: TransactionFormValue) => void;
  categories: Category[];
  accounts: Account[];
}) {
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showMore, setShowMore] = useState(
    Boolean(value.notes || value.tags || value.isPending || value.isRecurring)
  );
  const set = <K extends keyof TransactionFormValue>(key: K, v: TransactionFormValue[K]) =>
    onChange({ ...value, [key]: v });

  const sorted = useMemo(() => sortCategoriesAsTree(categories), [categories]);
  const visible = useMemo(() => {
    if (showAllCategories || sorted.length <= COLLAPSED_CATEGORIES) return sorted;
    const head = sorted.slice(0, COLLAPSED_CATEGORIES);
    // Keep the selected category visible even when the list is collapsed.
    const selected = sorted.find((c) => c.id === value.categoryId);
    return selected && !head.includes(selected) ? [...head, selected] : head;
  }, [sorted, showAllCategories, value.categoryId]);

  return (
    <View>
      <View style={styles.chips}>
        <Chip
          label="Spend"
          active={value.type === 'expense'}
          tone="coral"
          onPress={() => set('type', 'expense')}
        />
        <Chip
          label="Income"
          active={value.type === 'income'}
          tone="mint"
          onPress={() => set('type', 'income')}
        />
      </View>
      <Input
        label="Amount"
        value={value.amount}
        onChangeText={(t) => set('amount', t)}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />
      <Input
        label="What for?"
        value={value.description}
        onChangeText={(t) => set('description', t)}
        placeholder="Coffee, rent, paycheck…"
      />
      <Input
        label="Merchant (optional)"
        value={value.merchant}
        onChangeText={(t) => set('merchant', t)}
        placeholder="Swiggy"
      />
      <Input
        label="Date"
        value={value.date}
        onChangeText={(t) => set('date', t)}
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
      />

      {accounts.length > 1 ? (
        <View style={{ marginBottom: space.lg }}>
          <Caption style={{ marginBottom: space.sm }}>Account</Caption>
          <View style={styles.chips}>
            {accounts.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                active={value.accountId === a.id}
                onPress={() => set('accountId', a.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {categories.length > 0 ? (
        <View style={{ marginBottom: space.lg }}>
          <Caption style={{ marginBottom: space.sm }}>Category</Caption>
          <View style={styles.chips}>
            {visible.map((c) => (
              <Chip
                key={c.id}
                label={categoryLabel(c, categories)}
                active={value.categoryId === c.id}
                onPress={() => set('categoryId', value.categoryId === c.id ? undefined : c.id)}
              />
            ))}
            {sorted.length > COLLAPSED_CATEGORIES ? (
              <Chip
                label={showAllCategories ? 'Show fewer' : `All ${sorted.length}…`}
                onPress={() => setShowAllCategories((v) => !v)}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      <Pressable onPress={() => setShowMore((v) => !v)} style={{ marginBottom: space.lg }}>
        <Caption style={{ color: colors.mint }}>
          {showMore ? 'Hide extra details' : 'Notes, tags, pending, recurring…'}
        </Caption>
      </Pressable>

      {showMore ? (
        <>
          <Input
            label="Notes (optional)"
            value={value.notes}
            onChangeText={(t) => set('notes', t)}
            placeholder="Split with Riya"
            multiline
            maxLength={1000}
            style={{ minHeight: 72, textAlignVertical: 'top', paddingTop: 14 }}
          />
          <Input
            label="Tags (comma separated)"
            value={value.tags}
            onChangeText={(t) => set('tags', t)}
            placeholder="trip, work"
            autoCapitalize="none"
          />
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Body>Pending</Body>
              <Caption>Not cleared yet. Balance changes once it's no longer pending.</Caption>
            </View>
            <Switch
              value={value.isPending}
              onValueChange={(v) => set('isPending', v)}
              trackColor={{ true: colors.mint, false: colors.surface2 }}
            />
          </View>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Body>Recurring</Body>
              <Caption>Repeats regularly, like rent or a subscription.</Caption>
            </View>
            <Switch
              value={value.isRecurring}
              onValueChange={(v) => set('isRecurring', v)}
              trackColor={{ true: colors.mint, false: colors.surface2 }}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

/** Returns an error message, or null when the form can be sent. */
export function validateTransactionForm(
  v: TransactionFormValue,
  normalizedAmount: string | null
): { title: string; message: string } | null {
  if (!normalizedAmount) return { title: 'Amount', message: 'Enter a valid amount like 12.50' };
  if (!v.description.trim()) return { title: 'Description', message: 'Say what this was for.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return { title: 'Date', message: 'Use YYYY-MM-DD' };
  return null;
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.xl },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginBottom: space.lg,
  },
});
