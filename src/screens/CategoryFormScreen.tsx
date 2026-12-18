import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Alert, ScrollView, Pressable } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Input, Button, Chip, Caption, LoadingBlock } from '../components/ui';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type Category,
} from '../api/finance';
import { errorMessage } from '../api/client';
import { colors, space, radius } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'CategoryForm'>;

const PALETTE = [
  '#3DFFB0',
  '#FF6B6B',
  '#FFC857',
  '#5B8CFF',
  '#B57BFF',
  '#FF8FD1',
  '#4FD1C5',
  '#F6AD55',
  '#6B7280',
];

export function CategoryFormScreen({ navigation, route }: Props) {
  const categoryId = route.params?.categoryId;
  const [all, setAll] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [parentId, setParentId] = useState<string | null>(null);
  const [isSystem, setIsSystem] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listCategories()
      .then(({ categories }) => {
        setAll(categories || []);
        const current = categories.find((c) => c.id === categoryId);
        if (current) {
          setName(current.name);
          setColor(current.color || PALETTE[0]);
          setParentId(current.parentId ?? null);
          setIsSystem(Boolean(current.isSystem));
        }
      })
      .catch((e) => Alert.alert('Error', errorMessage(e, 'Could not load categories')))
      .finally(() => setLoading(false));
  }, [categoryId]);

  // Only top-level categories can be parents, and never the category itself.
  const parents = all
    .filter((c) => !c.parentId && c.id !== categoryId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const hasChildren = Boolean(categoryId && all.some((c) => c.parentId === categoryId));

  const onSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name', 'Give the category a name.');
      return;
    }
    setSaving(true);
    try {
      if (categoryId) {
        await updateCategory(
          categoryId,
          isSystem ? { color } : { name: name.trim(), color, parentId }
        );
      } else {
        await createCategory({ name: name.trim(), color, parentId: parentId ?? undefined });
      }
      navigation.goBack();
    } catch (e) {
      Alert.alert('Save failed', errorMessage(e, 'Could not save category'));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = () => {
    if (!categoryId) return;
    Alert.alert(
      'Delete category?',
      'Categories that have subcategories or transactions cannot be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await deleteCategory(categoryId);
              navigation.goBack();
            } catch (e) {
              Alert.alert('Delete failed', errorMessage(e, 'Could not delete category'));
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md, marginBottom: space.lg }}>
          {categoryId ? 'Edit category' : 'New category'}
        </Title>
        {loading ? (
          <LoadingBlock />
        ) : (
          <>
            <Input
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Tea & Snacks"
              editable={!isSystem}
            />
            {isSystem ? (
              <Caption style={{ marginTop: -space.sm, marginBottom: space.lg }}>
                Built-in category: only the colour can change.
              </Caption>
            ) : null}

            <Caption style={{ marginBottom: space.sm }}>Colour</Caption>
            <View style={styles.swatches}>
              {PALETTE.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  style={[
                    styles.swatch,
                    { backgroundColor: c },
                    color.toLowerCase() === c.toLowerCase() && styles.swatchActive,
                  ]}
                />
              ))}
            </View>

            {!isSystem && !hasChildren ? (
              <>
                <Caption style={{ marginBottom: space.sm }}>Inside (optional)</Caption>
                <View style={styles.chips}>
                  <Chip label="Top level" active={!parentId} onPress={() => setParentId(null)} />
                  {parents.map((p) => (
                    <Chip
                      key={p.id}
                      label={p.name}
                      active={parentId === p.id}
                      onPress={() => setParentId(p.id)}
                    />
                  ))}
                </View>
              </>
            ) : null}

            <Button label="Save" onPress={onSave} loading={saving} />
            {categoryId && !isSystem ? (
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
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.xl },
  swatch: { width: 36, height: 36, borderRadius: radius.full },
  swatchActive: { borderWidth: 3, borderColor: colors.white },
});
