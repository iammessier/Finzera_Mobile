import React, { useState } from 'react';
import { View, StyleSheet, Alert, ScrollView } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Input, Button } from '../components/ui';
import { extractToken, resendVerification, verifyEmail } from '../api/auth';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'VerifyEmail'>;

export function VerifyEmailScreen({ navigation }: Props) {
  const { user, refreshUser } = useAuth();
  const [link, setLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const onVerify = async () => {
    const token = extractToken(link);
    if (!token) {
      Alert.alert('Verification link', 'Paste the link from the email.');
      return;
    }
    setLoading(true);
    try {
      await verifyEmail(token);
      await refreshUser().catch(() => undefined);
      Alert.alert('Email verified', 'Thanks for confirming.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('Could not verify', errorMessage(e, 'The link may have expired. Send a new one.'));
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setResending(true);
    try {
      await resendVerification();
      Alert.alert('Sent', `We sent a new link to ${user?.email ?? 'your email'}.`);
    } catch (e) {
      Alert.alert('Could not send', errorMessage(e, 'Try again in a moment.'));
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Verify email</Title>
        <Body style={styles.sub}>
          Open the email we sent to {user?.email}, copy the link, and paste it here. Links work for 24
          hours.
        </Body>
        <View style={{ height: space.xl }} />
        <Input
          label="Verification link or code"
          autoCapitalize="none"
          autoCorrect={false}
          value={link}
          onChangeText={setLink}
          placeholder="https://…/verify-email?token=…"
        />
        <Button label="Verify" onPress={onVerify} loading={loading} />
        <View style={{ height: space.md }} />
        <Button label="Send a new link" variant="secondary" onPress={onResend} loading={resending} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
  sub: { color: colors.textSecondary, marginTop: space.sm },
});
