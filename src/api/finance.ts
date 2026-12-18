import { api } from './client';

export type Workspace = { id: string; name: string; plan?: string };
export type Account = { id: string; name: string; type: string; balance: string; currency: string };
export type Category = { id: string; name: string; color?: string; parentId?: string | null };
export type Transaction = {
  id: string;
  amount: string;
  currency: string;
  type: 'income' | 'expense';
  description: string;
  merchant?: string | null;
  date: string;
  categoryId?: string | null;
  accountId?: string | null;
};

export async function listWorkspaces() {
  return api<{ workspaces: Workspace[] }>('/workspaces');
}

export async function listAccounts() {
  return api<{ accounts: Account[] }>('/transactions/accounts');
}

export async function createAccount(input: {
  name: string;
  type?: 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other';
  currency?: string;
  balance?: string;
}) {
  return api<{ account: Account }>('/transactions/accounts', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      type: input.type ?? 'checking',
      currency: input.currency ?? 'USD',
      balance: input.balance ?? '0',
    }),
  });
}

export async function ensureDefaultAccount(): Promise<Account> {
  const { accounts } = await listAccounts();
  if (accounts.length > 0) return accounts[0];
  const { account } = await createAccount({ name: 'Cash', type: 'cash' });
  return account;
}

export async function listCategories() {
  return api<{ categories: Category[] }>('/transactions/categories');
}

export async function listTransactions(params?: { limit?: number; type?: string }) {
  const q = new URLSearchParams();
  if (params?.limit) q.set('limit', String(params.limit));
  if (params?.type) q.set('type', params.type);
  const qs = q.toString();
  return api<{ transactions: Transaction[]; total?: number }>(
    `/transactions${qs ? `?${qs}` : ''}`
  );
}

export async function createTransaction(input: {
  amount: string;
  currency?: string;
  type: 'income' | 'expense';
  description: string;
  date: string;
  merchant?: string;
  accountId?: string;
  categoryId?: string;
}) {
  return api<{ transaction: Transaction }>('/transactions', {
    method: 'POST',
    body: JSON.stringify({ currency: 'USD', ...input }),
  });
}


export async function updateTransaction(
  id: string,
  input: {
    amount?: string;
    currency?: string;
    type?: 'income' | 'expense';
    description?: string;
    date?: string;
    merchant?: string | null;
    accountId?: string | null;
    categoryId?: string | null;
  }
) {
  return api<{ transaction: Transaction }>(`/transactions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteTransaction(id: string) {
  return api<{ message?: string }>(`/transactions/${id}`, {
    method: 'DELETE',
  });
}

export async function getTransaction(id: string) {
  return api<{ transaction: Transaction }>(`/transactions/${id}`);
}

export type CsvUnmappedRow = {
  row: number;
  categoryName: string;
  date: string;
  amount: string;
  type: 'income' | 'expense';
  description: string;
  merchant?: string;
  currency?: string;
  notes?: string;
  accountId?: string;
};

export type CsvImportResult = {
  imported: number;
  failed: number;
  skipped: boolean;
  contentHash: string;
  errors: { row: number; message: string }[];
  unmapped?: CsvUnmappedRow[];
  transactionIds: string[];
};

export async function importCsv(input: {
  csv: string;
  accountId?: string;
  currency?: string;
  skipIfUnchanged?: boolean;
  categoryMappings?: Record<string, string>;
}) {
  return api<CsvImportResult>('/transactions/import', {
    method: 'POST',
    body: JSON.stringify({ currency: 'USD', skipIfUnchanged: true, ...input }),
  });
}

export async function bulkCreateTransactions(
  transactions: Array<{
    amount: string;
    currency?: string;
    type: 'income' | 'expense';
    description: string;
    date: string;
    merchant?: string;
    accountId?: string;
    categoryId?: string;
    notes?: string;
  }>
) {
  return api<{
    created?: unknown[];
    imported?: number;
    errors?: { index: number; message: string }[];
  }>('/transactions/bulk', {
    method: 'POST',
    body: JSON.stringify({ transactions }),
  });
}

export async function getSummary(startDate: string, endDate: string) {
  return api<{
    summary: {
      totalIncome: string;
      totalExpense?: string;
      totalExpenses?: string;
      netAmount: string;
      transactionCount?: number;
    };
  }>(`/transactions/summary?startDate=${startDate}&endDate=${endDate}`);
}

export async function askNl2sql(query: string) {
  return api<{
    success: boolean;
    data: unknown;
    sql?: string;
    explanation?: string;
    suggestions?: string[];
    metadata?: Record<string, unknown>;
  }>('/nl2sql/query', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}
