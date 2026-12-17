import { api } from './client';

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified?: boolean;
};

export type Tokens = { accessToken: string; refreshToken: string };

export async function register(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}) {
  return api<{ user: User; tokens: Tokens }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
    auth: false,
  });
}

export async function login(input: { email: string; password: string }) {
  return api<{ user: User; tokens: Tokens }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
    auth: false,
  });
}

export async function refresh(refreshToken: string) {
  return api<Tokens>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
    auth: false,
  });
}

export async function me() {
  return api<{ user: User }>('/auth/me');
}

export async function logout() {
  return api<{ message: string }>('/auth/logout', { method: 'POST' });
}
