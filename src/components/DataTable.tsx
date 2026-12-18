import React from 'react';
import { ScrollView, View, StyleSheet, Text } from 'react-native';
import { colors, space, type } from '../theme';

const MAX_ROWS = 50;

function cell(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if (typeof value === 'string') {
    // Show dates as YYYY-MM-DD and money-like decimals as-is.
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 10);
    return value;
  }
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return JSON.stringify(value);
}

function header(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase();
}

/** Rows of an Ask answer as a scrollable table. */
export function DataTable({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) {
    return <Text style={styles.empty}>No rows matched.</Text>;
  }
  const columns = Object.keys(rows[0]);
  const shown = rows.slice(0, MAX_ROWS);

  // A single value (e.g. "total spent") reads better as one big number.
  if (rows.length === 1 && columns.length === 1) {
    return (
      <View style={{ marginTop: space.sm }}>
        <Text style={styles.label}>{header(columns[0])}</Text>
        <Text style={styles.single}>{cell(rows[0][columns[0]])}</Text>
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.sm }}>
      <View>
        <View style={[styles.row, styles.headRow]}>
          {columns.map((c) => (
            <Text key={c} style={[styles.cell, styles.head]} numberOfLines={2}>
              {header(c)}
            </Text>
          ))}
        </View>
        {shown.map((r, i) => (
          <View key={i} style={styles.row}>
            {columns.map((c) => (
              <Text key={c} style={styles.cell} numberOfLines={2}>
                {cell(r[c])}
              </Text>
            ))}
          </View>
        ))}
        {rows.length > MAX_ROWS ? (
          <Text style={styles.empty}>Showing {MAX_ROWS} of {rows.length} rows.</Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: space.sm,
  },
  headRow: { borderBottomColor: colors.borderStrong },
  cell: { ...type.caption, color: colors.text, width: 120, paddingRight: space.md },
  head: { color: colors.textMuted, textTransform: 'uppercase', fontSize: 11 },
  empty: { ...type.caption, color: colors.textSecondary, marginTop: space.sm },
  label: { ...type.caption, color: colors.textMuted, textTransform: 'uppercase' },
  single: { ...type.title, color: colors.mint, marginTop: space.xs },
});
