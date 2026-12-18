import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string };
};

export type MainTabParamList = {
  Home: undefined;
  Activity: undefined;
  Ask: undefined;
  Add: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  EditTransaction: { transactionId: string };
  ImportCsv: undefined;
  ImportStatement: undefined;
  StatementReview: { importId: string };
  AskHistory: undefined;
  Plan: undefined;
  VerifyEmail: undefined;
  Accounts: undefined;
  AccountForm: { accountId?: string };
  Categories: undefined;
  CategoryForm: { categoryId?: string };
  Workspaces: undefined;
  WorkspaceDetail: { workspaceId: string };
};
