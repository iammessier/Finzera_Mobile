import { api } from './client';

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified?: boolean;
};

export type Tokens = { accessToken: string; refreshToken: string };

/** What the backend put in the access token. workspaceId is the active workspace. */
export type TokenPayload = { userId: string; email: string; workspaceId?: string };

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
  return api<{ user: User; tokenPayload?: TokenPayload }>('/auth/me');
}

export async function logout() {
  return api<{ message: string }>('/auth/logout', { method: 'POST' });
}

export async function forgotPassword(email: string) {
  return api<{ message: string }>('/auth/forgot', {
    method: 'POST',
    body: JSON.stringify({ email }),
    auth: false,
  });
}

export async function resetPassword(token: string, password: string) {
  return api<{ message: string }>('/auth/reset', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
    auth: false,
  });
}

export async function verifyEmail(token: string) {
  return api<{ message: string }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
    auth: false,
  });
}

export async function resendVerification() {
  return api<{ message: string }>('/auth/resend-verification', { method: 'POST' });
}

/** Same rule as the backend: 8+ characters with upper, lower and a digit. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Add an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Add a lowercase letter.';
  if (!/\d/.test(password)) return 'Add a number.';
  return null;
}

/**
 * Emails contain a link like https://…/reset-password?token=XYZ.
 * Accept either the whole link or the bare token.
 */
export function extractToken(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/[?&]token=([^&\s]+)/);
  return match ? decodeURIComponent(match[1]) : trimmed;
}
