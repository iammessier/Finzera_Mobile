import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../auth/AuthContext';
import { LoadingBlock } from '../components/ui';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ActivityScreen } from '../screens/ActivityScreen';
import { AskScreen } from '../screens/AskScreen';
import { AddScreen } from '../screens/AddScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { EditTransactionScreen } from '../screens/EditTransactionScreen';
import { ImportCsvScreen } from '../screens/ImportCsvScreen';
import { ImportStatementScreen } from '../screens/ImportStatementScreen';
import { StatementReviewScreen } from '../screens/StatementReviewScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { VerifyEmailScreen } from '../screens/VerifyEmailScreen';
import { AskHistoryScreen } from '../screens/AskHistoryScreen';
import { PlanScreen } from '../screens/PlanScreen';
import { AccountsScreen } from '../screens/AccountsScreen';
import { AccountFormScreen } from '../screens/AccountFormScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { CategoryFormScreen } from '../screens/CategoryFormScreen';
import { WorkspacesScreen } from '../screens/WorkspacesScreen';
import { WorkspaceDetailScreen } from '../screens/WorkspaceDetailScreen';
import { colors, type } from '../theme';
import type { AuthStackParamList, MainTabParamList, RootStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bgElevated,
    text: colors.text,
    border: colors.border,
    primary: colors.mint,
    notification: colors.coral,
  },
};

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  const glyph =
    label === 'Home'
      ? '⌂'
      : label === 'Activity'
        ? '☰'
        : label === 'Ask'
          ? '?'
          : label === 'Add'
            ? '+'
            : '◉';
  return (
    <View style={styles.iconWrap}>
      <Text style={[styles.icon, focused && styles.iconFocused]}>{glyph}</Text>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: colors.mint,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused }) => <TabIcon label={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Ask" component={AskScreen} />
      <Tab.Screen name="Add" component={AddScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function AuthFlow() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    </AuthStack.Navigator>
  );
}

const modal = { presentation: 'modal', animation: 'slide_from_bottom' } as const;

function AppStack() {
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <RootStack.Screen name="MainTabs" component={MainTabs} />
      <RootStack.Screen
        name="EditTransaction"
        component={EditTransactionScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <RootStack.Screen
        name="ImportCsv"
        component={ImportCsvScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <RootStack.Screen
        name="ImportStatement"
        component={ImportStatementScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <RootStack.Screen name="StatementReview" component={StatementReviewScreen} />
      <RootStack.Screen name="AskHistory" component={AskHistoryScreen} />
      <RootStack.Screen name="Plan" component={PlanScreen} />
      <RootStack.Screen name="VerifyEmail" component={VerifyEmailScreen} options={modal} />
      <RootStack.Screen name="Accounts" component={AccountsScreen} />
      <RootStack.Screen name="AccountForm" component={AccountFormScreen} options={modal} />
      <RootStack.Screen name="Categories" component={CategoriesScreen} />
      <RootStack.Screen name="CategoryForm" component={CategoryFormScreen} options={modal} />
      <RootStack.Screen name="Workspaces" component={WorkspacesScreen} />
      <RootStack.Screen name="WorkspaceDetail" component={WorkspaceDetailScreen} />
    </RootStack.Navigator>
  );
}

export function RootNavigator() {
  const { user, bootstrapping } = useAuth();

  if (bootstrapping) {
    return (
      <View style={styles.boot}>
        <LoadingBlock />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {user ? <AppStack /> : <AuthFlow />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  boot: { flex: 1, backgroundColor: colors.bg },
  tabBar: {
    backgroundColor: colors.bgElevated,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: 84,
    paddingTop: 8,
    paddingBottom: 20,
  },
  tabLabel: { ...type.micro, fontSize: 11, letterSpacing: 0.4, textTransform: 'none' },
  iconWrap: { alignItems: 'center', justifyContent: 'center', minWidth: 28, minHeight: 28 },
  icon: { fontSize: 18, color: colors.textMuted },
  iconFocused: { color: colors.mint },
});
