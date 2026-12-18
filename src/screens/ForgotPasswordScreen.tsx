import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Title, Body, Input, Button, Caption } from '../components/ui';
import { forgotPassword } from '../api/auth';
import { errorMessage } from '../api/client';
import { colors, space } from '../theme';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      Alert.alert('Email', 'Enter the email you signed up with.');
      return;
    }
    setLoading(true);
    try {
      await forgotPassword(trimmed);
      setSent(true);
    } catch (e) {
      Alert.alert('Could not send', errorMessage(e, 'Try again in a moment.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen scroll>
      <View style={{ height: space.xl }} />
      <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
      <Title style={{ marginTop: space.lg }}>Reset password</Title>
      {sent ? (
        <>
          <Body style={styles.sub}>
            If an account exists for {email.trim()}, we sent a reset link. It works for one hour.
          </Body>
          <View style={{ height: space.xl }} />
          <Button
            label="I have the link"
            onPress={() => navigation.navigate('ResetPassword', {})}
          />
          <View style={{ height: space.md }} />
          <Button label="Send again" variant="secondary" onPress={onSubmit} loading={loading} />
        </>
      ) : (
        <>
          <Body style={styles.sub}>We'll email you a link to set a new password.</Body>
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
          <Button label="Send reset link" onPress={onSubmit} loading={loading} />
          <View style={{ height: space.lg }} />
          <Button
            label="Already have a link?"
            variant="ghost"
            onPress={() => navigation.navigate('ResetPassword', {})}
          />
        </>
      )}
      <Caption style={{ marginTop: space.xl, color: colors.textMuted }}>
        Check your spam folder if it doesn't arrive in a few minutes.
      </Caption>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { color: colors.textSecondary, marginTop: space.sm },
});
