import { api } from './client';
import type { Workspace } from './finance';

export type Role = 'owner' | 'admin' | 'member' | 'viewer';
export const INVITE_ROLES: Exclude<Role, 'owner'>[] = ['admin', 'member', 'viewer'];

export type Member = {
  id: string;
  workspaceId: string;
  userId: string;
  role: Role;
  /** null means the invite has not been accepted yet. */
  joinedAt: string | null;
  invitedAt?: string | null;
  user: { id: string; email: string; firstName: string; lastName: string };
};

export async function getWorkspace(id: string) {
  return api<{ workspace: Workspace }>(`/workspaces/${id}`);
}

export async function createWorkspace(name: string) {
  return api<{ workspace: Workspace }>('/workspaces', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function renameWorkspace(id: string, name: string) {
  return api<{ workspace: Workspace }>(`/workspaces/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name }),
  });
}

export async function deleteWorkspace(id: string) {
  return api<{ message?: string }>(`/workspaces/${id}`, { method: 'DELETE' });
}

/**
 * Members of a workspace. The backend answers 403 NOT_WORKSPACE_MEMBER when the
 * caller has only a pending invite there.
 */
export async function getMembers(id: string) {
  return api<{ workspace: Workspace & { members: Member[] } }>(`/workspaces/${id}/members`);
}

export async function inviteMember(id: string, email: string, role: Exclude<Role, 'owner'>) {
  return api<{ message?: string }>(`/workspaces/${id}/invite`, {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  });
}

export async function acceptInvite(id: string) {
  return api<{ member: Member }>(`/workspaces/${id}/accept-invite`, { method: 'POST' });
}

export async function changeMemberRole(id: string, userId: string, role: Exclude<Role, 'owner'>) {
  return api<{ message?: string }>(`/workspaces/${id}/members/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({ role }),
  });
}

export async function removeMember(id: string, userId: string) {
  return api<{ message?: string }>(`/workspaces/${id}/members/${userId}`, { method: 'DELETE' });
}
