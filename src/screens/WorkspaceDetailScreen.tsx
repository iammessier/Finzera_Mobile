import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, Input, Card, Chip, Micro, LoadingBlock } from '../components/ui';
import {
  INVITE_ROLES,
  acceptInvite,
  changeMemberRole,
  deleteWorkspace,
  getMembers,
  inviteMember,
  removeMember,
  renameWorkspace,
  type Member,
  type Role,
} from '../api/workspace';
import type { Workspace } from '../api/finance';
import { ApiError, errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'WorkspaceDetail'>;

const ROLE_LABEL: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
  viewer: 'Viewer',
};

export function WorkspaceDetailScreen({ navigation, route }: Props) {
  const { workspaceId } = route.params;
  const { user, activeWorkspaceId } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [pendingInvite, setPendingInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<Role, 'owner'>>('member');

  const load = useCallback(async () => {
    try {
      const res = await getMembers(workspaceId);
      setWorkspace(res.workspace);
      setName(res.workspace.name);
      setMembers(res.workspace.members || []);
      setPendingInvite(false);
    } catch (e) {
      // Listed but not joined: the user has an invite waiting.
      if (e instanceof ApiError && e.code === 'NOT_WORKSPACE_MEMBER') {
        setPendingInvite(true);
      } else {
        Alert.alert('Error', errorMessage(e, 'Could not load workspace'));
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const me = members.find((m) => m.userId === user?.id);
  const myRole = me?.role;
  const canManage = myRole === 'owner' || myRole === 'admin';
  const isOwner = myRole === 'owner';

  const run = async (action: () => Promise<unknown>, failTitle: string, after?: () => void) => {
    setBusy(true);
    try {
      await action();
      after?.();
      await load();
    } catch (e) {
      const message =
        e instanceof ApiError && e.code === 'USER_NOT_FOUND'
          ? 'No Finzera account uses that email. Ask them to sign up first, then invite them again.'
          : errorMessage(e, 'Try again in a moment.');
      Alert.alert(failTitle, message);
    } finally {
      setBusy(false);
    }
  };

  const onAccept = () =>
    run(() => acceptInvite(workspaceId), 'Could not accept', () =>
      Alert.alert('Joined', "You're now a member of this workspace.")
    );

  const onRename = () => {
    if (!name.trim() || name.trim() === workspace?.name) return;
    run(() => renameWorkspace(workspaceId, name.trim()), 'Rename failed');
  };

  const onInvite = () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      Alert.alert('Email', 'Enter a valid email address.');
      return;
    }
    run(() => inviteMember(workspaceId, email, inviteRole), 'Invite failed', () => {
      setInviteEmail('');
      Alert.alert('Invite sent', `${email} will get an email. They need a Finzera account first.`);
    });
  };

  const onRole = (m: Member) => {
    Alert.alert(`Role for ${m.user.firstName}`, undefined, [
      ...INVITE_ROLES.map((r) => ({
        text: ROLE_LABEL[r],
        onPress: () => {
          if (r !== m.role) run(() => changeMemberRole(workspaceId, m.userId, r), 'Role change failed');
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const onRemove = (m: Member) => {
    Alert.alert(`Remove ${m.user.firstName}?`, 'They lose access to this workspace.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => run(() => removeMember(workspaceId, m.userId), 'Remove failed'),
      },
    ]);
  };

  const onDelete = () => {
    Alert.alert(
      'Delete workspace?',
      'Everyone loses access to its transactions. This cannot be undone from the app.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deleteWorkspace(workspaceId);
              navigation.goBack();
            } catch (e) {
              Alert.alert('Delete failed', errorMessage(e, 'Try again in a moment.'));
              setBusy(false);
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
        {loading ? (
          <LoadingBlock />
        ) : pendingInvite ? (
          <>
            <Title style={{ marginTop: space.md }}>Invitation</Title>
            <Body style={{ marginTop: space.sm, color: colors.textSecondary }}>
              You've been invited to this workspace. Accept to see its members.
            </Body>
            <View style={{ height: space.xl }} />
            <Button label="Accept invite" onPress={onAccept} loading={busy} />
          </>
        ) : workspace ? (
          <>
            <Title style={{ marginTop: space.md }}>{workspace.name}</Title>
            <Caption style={{ marginTop: space.xs }}>
              {workspace.id === activeWorkspaceId ? 'Active workspace · ' : ''}
              {myRole ? `You are ${ROLE_LABEL[myRole].toLowerCase()}` : ''}
            </Caption>

            {canManage ? (
              <Card style={{ marginTop: space.xl }}>
                <Input label="Name" value={name} onChangeText={setName} />
                <Button
                  label="Rename"
                  variant="secondary"
                  onPress={onRename}
                  disabled={!name.trim() || name.trim() === workspace.name}
                  loading={busy}
                />
              </Card>
            ) : null}

            <Micro style={{ marginTop: space.xl }}>Members</Micro>
            {members.map((m) => {
              const isMe = m.userId === user?.id;
              const manageable = canManage && !isMe && m.role !== 'owner';
              return (
                <View key={m.id} style={styles.memberRow}>
                  <View style={{ flex: 1 }}>
                    <Body style={{ fontWeight: '600' }}>
                      {m.user.firstName} {m.user.lastName}
                      {isMe ? ' (you)' : ''}
                    </Body>
                    <Caption>
                      {m.user.email} · {ROLE_LABEL[m.role]}
                      {m.joinedAt ? '' : ' · invite pending'}
                    </Caption>
                  </View>
                  {manageable ? (
                    <View style={styles.memberActions}>
                      <Chip label="Role" onPress={() => onRole(m)} />
                      <Chip label="Remove" tone="coral" active onPress={() => onRemove(m)} />
                    </View>
                  ) : null}
                </View>
              );
            })}

            {canManage ? (
              <Card style={{ marginTop: space.xl }}>
                <Micro>Invite someone</Micro>
                <View style={{ height: space.md }} />
                <Input
                  label="Email"
                  value={inviteEmail}
                  onChangeText={setInviteEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="friend@email.com"
                />
                <View style={styles.chips}>
                  {INVITE_ROLES.map((r) => (
                    <Chip
                      key={r}
                      label={ROLE_LABEL[r]}
                      active={inviteRole === r}
                      onPress={() => setInviteRole(r)}
                    />
                  ))}
                </View>
                <Button label="Send invite" onPress={onInvite} loading={busy} />
              </Card>
            ) : null}

            {isOwner ? (
              <View style={{ marginTop: space.xxl }}>
                <Button label="Delete workspace" variant="danger" onPress={onDelete} disabled={busy} />
              </View>
            ) : null}
          </>
        ) : (
          <Caption style={{ marginTop: space.lg }}>Workspace not found.</Caption>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  memberActions: { flexDirection: 'row', gap: space.sm },
});
