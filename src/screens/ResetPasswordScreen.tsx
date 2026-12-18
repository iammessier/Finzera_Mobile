import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Title, Body, Input, Button } from '../components/ui';
import { extractToken, passwordProblem, resetPassword } from '../api/auth';
import { errorMessage } from '../api/client';
import { colors, space } from '../theme';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation, route }: Props) {
  const [link, setLink] = useState(route.params?.token ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    const token = extractToken(link);
    if (!token) {
      Alert.alert('Reset link', 'Paste the link from the email.');
      return;
    }
    const problem = passwordProblem(password);
    if (problem) {
      Alert.alert('Password', problem);
      return;
    }
    if (password !== confirm) {
      Alert.alert('Password', "The two passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      await resetPassword(token, password);
      Alert.alert('Password updated', 'Sign in with your new password.', [
        { text: 'OK', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (e) {
      Alert.alert(
        'Reset failed',
        errorMessage(e, 'The link may have expired. Ask for a new one.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <View style={{ height: space.xl }} />
      <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
      <Title style={{ marginTop: space.lg }}>New password</Title>
      <Body style={styles.sub}>Paste the link from the reset email, then pick a new password.</Body>
      <View style={{ height: space.xl }} />
      <Input
        label="Reset link or code"
        autoCapitalize="none"
        autoCorrect={false}
        value={link}
        onChangeText={setLink}
        placeholder="https://…/reset-password?token=…"
      />
      <Input
        label="New password"
        secureTextEntry
        autoComplete="new-password"
        value={password}
        onChangeText={setPassword}
        placeholder="8+ chars, upper, lower, number"
      />
      <Input
        label="Confirm password"
        secureTextEntry
        autoComplete="new-password"
        value={confirm}
        onChangeText={setConfirm}
        placeholder="Same again"
      />
      <Button label="Set password" onPress={onSubmit} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { color: colors.textSecondary, marginTop: space.sm },
});
