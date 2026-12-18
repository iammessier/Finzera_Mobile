import { api } from './client';

export type PlanName = 'free' | 'pro' | 'enterprise';

export type PlanStatus = {
  plan: PlanName | string;
  limits: {
    /** null = unlimited */
    nl2sqlQueriesPerDay: number | null;
    maxSeats: number | null;
    aiEnabled: boolean;
  };
};

export async function getPlan(workspaceId?: string) {
  const qs = workspaceId ? `?workspaceId=${workspaceId}` : '';
  return api<PlanStatus>(`/billing/plan${qs}`);
}

/** Owner or admin only. Returns a Stripe Checkout URL to open in the browser. */
export async function startCheckout(workspaceId: string) {
  return api<{ url: string }>('/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ workspaceId }),
  });
}
