import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Title, Body, Input, Button, Caption } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { colors, space } from '../theme';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing info', 'Email and password are required.');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not sign in';
      Alert.alert('Sign in failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <Caption style={styles.brand}>FINZERA</Caption>
      <Title>Welcome back</Title>
      <Body style={styles.sub}>Pick up where you left off.</Body>
      <View style={{ height: space.xl }} />
      <Input
        label="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@email.com"
      />
      <Input
        label="Password"
        secureTextEntry
        autoComplete="password"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
      />
      <Button label="Sign in" onPress={onSubmit} loading={loading} />
      <View style={{ height: space.md }} />
      <Button
        label="Forgot password?"
        variant="ghost"
        onPress={() => navigation.navigate('ForgotPassword')}
      />
      <View style={{ height: space.md }} />
      <Button
        label="Need an account? Register"
        variant="ghost"
        onPress={() => navigation.navigate('Register')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { color: colors.mint, marginTop: space.xl, marginBottom: space.md, letterSpacing: 2 },
  sub: { color: colors.textSecondary, marginTop: space.sm },
});
