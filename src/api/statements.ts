import { Platform } from 'react-native';
import { File as FSFile } from 'expo-file-system';
import { api } from './client';

/** Bank statement import: upload any statement, review unsure rows, import. */

export type StatementImportStatus = 'processing' | 'review' | 'importing' | 'imported' | 'discarded' | 'failed';

export type StatementImport = {
  id: string;
  fileName: string;
  fileKind: string;
  method: string | null;
  status: StatementImportStatus;
  stage: 'reading' | 'categorising' | null;
  error: string | null;
  warnings: string[];
  accountId: string | null;
  currency: string;
  threshold: number;
  totalRows: number;
  classifiedRows: number;
  reviewRows: number;
  duplicateRows: number;
  importedRows: number;
  createdAt: string;
};

export type StatementRow = {
  id: string;
  rowIndex: number;
  date: string;
  description: string;
  merchant: string | null;
  amount: string;
  type: 'income' | 'expense';
  balance: string | null;
  reference: string | null;
  balanceOk: boolean | null;
  suggestedCategoryId: string | null;
  confidence: number;
  source: 'learned' | 'rule' | 'llm' | 'none';
  needsReview: boolean;
  duplicateOfId: string | null;
  duplicateKind: 'exact' | 'possible' | null;
};

export type StatementConfig = {
  reviewThreshold: number;
  aiEnabled: boolean;
  maxUploadMb: number;
  accepted: string[];
};

export type PickedFile = {
  uri: string;
  name: string;
  mimeType?: string | null;
  /** Browser File object (web only). */
  file?: File;
};

export async function getStatementConfig() {
  return api<StatementConfig>('/statements/config');
}

export async function uploadStatement(
  picked: PickedFile,
  options: { password?: string; accountId?: string; currency?: string; threshold?: number } = {}
) {
  const form = new FormData();
  if (Platform.OS === 'web' && picked.file) {
    form.append('file', picked.file, picked.name);
  } else {
    // Expo replaces the global fetch with expo/fetch, which cannot send React Native's
    // { uri, name, type } file parts: it throws "Unsupported FormDataPart
    // implementation" before any request is made. An expo-file-system File
    // implements Blob's bytes(), which it can send; its name and type become
    // the part's filename and content type.
    form.append('file', new FSFile(picked.uri) as unknown as Blob);
  }
  if (options.password) form.append('password', options.password);
  if (options.accountId) form.append('accountId', options.accountId);
  if (options.currency) form.append('currency', options.currency);
  if (options.threshold !== undefined) form.append('threshold', String(options.threshold));
  return api<{ import: StatementImport }>('/statements', { method: 'POST', body: form });
}

export async function getStatementImport(id: string) {
  return api<{ import: StatementImport; rows: StatementRow[] }>(`/statements/${id}`);
}

export async function listStatementImports() {
  return api<{ imports: StatementImport[] }>('/statements');
}

export type StatementRowDecision = {
  id: string;
  include?: boolean;
  categoryId?: string | null;
  type?: 'income' | 'expense';
};

export type StatementCommitResult = {
  imported: number;
  skipped: number;
  failed: number;
  errors: { rowIndex: number; message: string }[];
  learned: number;
  transactionIds: string[];
};

export async function commitStatementImport(id: string, body: { accountId?: string | null; rows: StatementRowDecision[] }) {
  return api<StatementCommitResult>(`/statements/${id}/import`, { method: 'POST', body: JSON.stringify(body) });
}

export async function discardStatementImport(id: string) {
  return api<null>(`/statements/${id}`, { method: 'DELETE' });
}
