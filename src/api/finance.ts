import { api } from './client';
import { getDefaultCurrency } from '../utils/format';

export type Workspace = { id: string; name: string; plan?: string; ownerId?: string };

export type AccountType = 'checking' | 'savings' | 'credit_card' | 'cash' | 'investment' | 'other';
export const ACCOUNT_TYPES: AccountType[] = [
  'checking',
  'savings',
  'credit_card',
  'cash',
  'investment',
  'other',
];

export type Account = {
  id: string;
  name: string;
  type: AccountType | string;
  balance: string;
  currency: string;
  institution?: string | null;
  lastFourDigits?: string | null;
  isActive?: boolean;
};

export type Category = {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  parentId?: string | null;
  isSystem?: boolean;
};

export type CategoryNode = Category & { children?: CategoryNode[] };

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
  notes?: string | null;
  /** The backend stores tags as one comma-separated string. */
  tags?: string[] | string | null;
  isPending?: boolean;
  isRecurring?: boolean;
};

export type TransactionInput = {
  amount: string;
  currency?: string;
  type: 'income' | 'expense';
  description: string;
  date: string;
  merchant?: string;
  accountId?: string;
  categoryId?: string;
  notes?: string;
  tags?: string[];
  isPending?: boolean;
  isRecurring?: boolean;
};

export type TransactionUpdate = {
  amount?: string;
  currency?: string;
  type?: 'income' | 'expense';
  description?: string;
  date?: string;
  merchant?: string | null;
  accountId?: string | null;
  categoryId?: string | null;
  notes?: string | null;
  tags?: string[] | null;
  isPending?: boolean;
  isRecurring?: boolean;
};

export type TransactionFilters = {
  limit?: number;
  offset?: number;
  type?: 'income' | 'expense';
  accountId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
};

// ==================== Workspaces (list only; see api/workspace.ts) ====================

export async function listWorkspaces() {
  return api<{ workspaces: Workspace[] }>('/workspaces');
}

// ==================== Accounts ====================

export async function listAccounts() {
  return api<{ accounts: Account[] }>('/transactions/accounts');
}

export async function getAccount(id: string) {
  return api<{ account: Account }>(`/transactions/accounts/${id}`);
}

export async function createAccount(input: {
  name: string;
  type?: AccountType;
  currency?: string;
  balance?: string;
  institution?: string;
  lastFourDigits?: string;
}) {
  return api<{ account: Account }>('/transactions/accounts', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      type: input.type ?? 'checking',
      currency: input.currency ?? getDefaultCurrency(),
      balance: input.balance ?? '0',
    }),
  });
}

export async function updateAccount(
  id: string,
  input: {
    name?: string;
    type?: AccountType;
    currency?: string;
    balance?: string;
    institution?: string | null;
    lastFourDigits?: string | null;
  }
) {
  return api<{ account: Account }>(`/transactions/accounts/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteAccount(id: string) {
  return api<{ message: string }>(`/transactions/accounts/${id}`, { method: 'DELETE' });
}

export async function ensureDefaultAccount(): Promise<Account> {
  const { accounts } = await listAccounts();
  if (accounts.length > 0) return accounts[0];
  const { account } = await createAccount({ name: 'Cash', type: 'cash' });
  return account;
}

// ==================== Categories ====================

export async function listCategories() {
  return api<{ categories: Category[] }>('/transactions/categories');
}

export async function getCategoryTree() {
  return api<{ categories: CategoryNode[] }>('/transactions/categories/tree');
}

export async function createCategory(input: {
  name: string;
  color?: string;
  icon?: string;
  parentId?: string;
}) {
  return api<{ category: Category }>('/transactions/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateCategory(
  id: string,
  input: { name?: string; color?: string; icon?: string; parentId?: string | null }
) {
  return api<{ category: Category }>(`/transactions/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export async function deleteCategory(id: string) {
  return api<{ message: string }>(`/transactions/categories/${id}`, { method: 'DELETE' });
}

/** "Food › Groceries" for subcategories, plain name for top-level ones. */
export function categoryLabel(c: Category, all: Category[]): string {
  if (!c.parentId) return c.name;
  const parent = all.find((p) => p.id === c.parentId);
  return parent ? `${parent.name} › ${c.name}` : c.name;
}

/** Parents first, each followed by its children, so pickers read as a tree. */
export function sortCategoriesAsTree(all: Category[]): Category[] {
  const parents = all.filter((c) => !c.parentId).sort((a, b) => a.name.localeCompare(b.name));
  const out: Category[] = [];
  for (const p of parents) {
    out.push(p);
    out.push(
      ...all.filter((c) => c.parentId === p.id).sort((a, b) => a.name.localeCompare(b.name))
    );
  }
  // Children whose parent is missing still show up.
  for (const c of all) if (!out.includes(c)) out.push(c);
  return out;
}

// ==================== Transactions ====================

export async function listTransactions(params: TransactionFilters = {}) {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') q.set(key, String(value));
  }
  const qs = q.toString();
  return api<{ transactions: Transaction[]; total: number }>(
    `/transactions${qs ? `?${qs}` : ''}`
  );
}

export async function getTransaction(id: string) {
  return api<{ transaction: Transaction }>(`/transactions/${id}`);
}

export async function createTransaction(input: TransactionInput) {
  return api<{ transaction: Transaction }>('/transactions', {
    method: 'POST',
    body: JSON.stringify({ currency: getDefaultCurrency(), ...input }),
  });
}

export async function updateTransaction(id: string, input: TransactionUpdate) {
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

/** Tags from the API come back as "a,b"; older or other clients may send an array. */
export function tagsToText(tags: Transaction['tags']): string {
  if (!tags) return '';
  return (Array.isArray(tags) ? tags : tags.split(','))
    .map((t) => t.trim())
    .filter(Boolean)
    .join(', ');
}

/** "food, rent , ,trip" → ["food", "rent", "trip"] */
export function parseTags(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

// ==================== Import / bulk ====================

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
  /** Row errors plus rows waiting for a category mapping. */
  failed: number;
  skipped: boolean;
  contentHash: string;
  errors: { row: number; message: string }[];
  unmapped: CsvUnmappedRow[];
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
    body: JSON.stringify({ currency: getDefaultCurrency(), skipIfUnchanged: true, ...input }),
  });
}

export type BulkCreateResult = {
  created: Transaction[];
  errors: { index: number; message: string }[];
  imported: number;
  failed: number;
};

export async function bulkCreateTransactions(transactions: TransactionInput[]) {
  return api<BulkCreateResult>('/transactions/bulk', {
    method: 'POST',
    body: JSON.stringify({ transactions }),
  });
}

// ==================== Summaries ====================

export type Summary = {
  totalIncome: string;
  totalExpense: string;
  netAmount: string;
  transactionCount: number;
};

export async function getSummary(startDate: string, endDate: string) {
  return api<{ summary: Summary }>(
    `/transactions/summary?startDate=${startDate}&endDate=${endDate}`
  );
}

export type CategorySpend = {
  categoryId: string | null;
  categoryName: string;
  totalAmount: string;
  transactionCount: number;
};

export async function getCategorySummary(startDate: string, endDate: string) {
  return api<{ summary: CategorySpend[] }>(
    `/transactions/summary/categories?startDate=${startDate}&endDate=${endDate}`
  );
}
