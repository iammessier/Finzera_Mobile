import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, EmptyState, LoadingBlock } from '../components/ui';
import { getCategoryTree, type CategoryNode } from '../api/finance';
import { colors, space, hit, radius } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Categories'>;

type Row = { node: CategoryNode; depth: number };

function flatten(nodes: CategoryNode[], depth = 0): Row[] {
  const sorted = [...nodes].sort((a, b) => a.name.localeCompare(b.name));
  return sorted.flatMap((n) => [{ node: n, depth }, ...flatten(n.children || [], depth + 1)]);
}

export function CategoriesScreen({ navigation }: Props) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      getCategoryTree()
        .then((r) => setRows(flatten(r.categories || [])))
        .catch(() => setRows([]))
        .finally(() => setLoading(false));
    }, [])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Categories</Title>
        <Caption style={{ marginTop: space.sm }}>
          Built-in categories can be recoloured but not renamed or deleted.
        </Caption>
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.node.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState title="No categories" />}
          renderItem={({ item: { node, depth } }) => (
            <Pressable
              style={({ pressed }) => [
                styles.row,
                { paddingLeft: depth * space.xl },
                pressed && { opacity: 0.7 },
              ]}
              onPress={() => navigation.navigate('CategoryForm', { categoryId: node.id })}
            >
              <View style={[styles.dot, { backgroundColor: node.color || colors.textMuted }]} />
              <Body style={{ flex: 1, fontWeight: depth === 0 ? '600' : '400' }}>{node.name}</Body>
              {node.isSystem ? <Caption>built-in</Caption> : null}
            </Pressable>
          )}
          ListFooterComponent={
            <View style={{ marginTop: space.xl }}>
              <Button label="Add category" onPress={() => navigation.navigate('CategoryForm', {})} />
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  list: { paddingHorizontal: space.xl, paddingBottom: space.xxxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: hit,
  },
  dot: { width: 12, height: 12, borderRadius: radius.full },
});
