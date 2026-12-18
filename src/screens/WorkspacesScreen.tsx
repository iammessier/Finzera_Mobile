import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, Input, Card, LoadingBlock } from '../components/ui';
import { listWorkspaces, type Workspace } from '../api/finance';
import { createWorkspace } from '../api/workspace';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { colors, space, hit } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Workspaces'>;

export function WorkspacesScreen({ navigation }: Props) {
  const { activeWorkspaceId } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await listWorkspaces();
      setWorkspaces(res.workspaces || []);
    } catch {
      setWorkspaces([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onCreate = async () => {
    if (!newName.trim()) {
      Alert.alert('Name', 'Give the workspace a name.');
      return;
    }
    setCreating(true);
    try {
      await createWorkspace(newName.trim());
      setNewName('');
      setShowCreate(false);
      await load();
    } catch (e) {
      Alert.alert('Could not create', errorMessage(e, 'Try again in a moment.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Workspaces</Title>
        <Caption style={{ marginTop: space.sm }}>
          Share a ledger with family or a team. The app shows the active workspace's money.
        </Caption>
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={workspaces}
          keyExtractor={(w) => w.id}
          contentContainerStyle={styles.list}
          renderItem={({ item: w }) => (
            <Pressable
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() => navigation.navigate('WorkspaceDetail', { workspaceId: w.id })}
            >
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '600' }}>{w.name}</Body>
                <Caption style={{ textTransform: 'capitalize' }}>{w.plan ?? 'free'} plan</Caption>
              </View>
              {w.id === activeWorkspaceId ? (
                <Caption style={{ color: colors.mint }}>Active</Caption>
              ) : null}
            </Pressable>
          )}
          ListFooterComponent={
            <View style={{ marginTop: space.xl }}>
              {showCreate ? (
                <Card>
                  <Input
                    label="New workspace name"
                    value={newName}
                    onChangeText={setNewName}
                    placeholder="Family"
                    autoFocus
                  />
                  <Button label="Create" onPress={onCreate} loading={creating} />
                  <View style={{ height: space.sm }} />
                  <Button label="Cancel" variant="ghost" onPress={() => setShowCreate(false)} />
                </Card>
              ) : (
                <Button label="New workspace" onPress={() => setShowCreate(true)} />
              )}
              <Caption style={{ marginTop: space.lg, color: colors.textMuted }}>
                Switching the active workspace isn't possible yet. The server ties your session to
                the first workspace you joined.
              </Caption>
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
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    minHeight: hit,
  },
});
