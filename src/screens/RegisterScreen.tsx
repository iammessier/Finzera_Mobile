import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Title, Body, Input, Button, Caption } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { passwordProblem } from '../api/auth';
import { colors, space } from '../theme';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const { signUp } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      Alert.alert('Missing info', 'All fields are required.');
      return;
    }
    const problem = passwordProblem(password);
    if (problem) {
      Alert.alert('Password', problem);
      return;
    }
    setLoading(true);
    try {
      await signUp({ email, password, firstName, lastName });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Could not create account';
      Alert.alert('Register failed', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <Caption style={styles.brand}>FINZERA</Caption>
      <Title>Join the soft launch</Title>
      <Body style={styles.sub}>
        Password needs 8+ chars, upper, lower, and a number.
      </Body>
      <View style={{ height: space.xl }} />
      <Input label="First name" value={firstName} onChangeText={setFirstName} placeholder="Ava" autoComplete="given-name" />
      <Input label="Last name" value={lastName} onChangeText={setLastName} placeholder="Lee" autoComplete="family-name" />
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
        autoComplete="new-password"
        value={password}
        onChangeText={setPassword}
        placeholder="••••••••"
      />
      <Button label="Create account" onPress={onSubmit} loading={loading} />
      <View style={{ height: space.lg }} />
      <Button
        label="Already have an account? Sign in"
        variant="ghost"
        onPress={() => navigation.navigate('Login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { color: colors.mint, marginTop: space.xl, marginBottom: space.md, letterSpacing: 2 },
  sub: { color: colors.textSecondary, marginTop: space.sm },
});
