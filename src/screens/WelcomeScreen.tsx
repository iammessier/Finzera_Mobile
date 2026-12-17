import React from 'react';
import { View, StyleSheet } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Hero, Body, Button, Caption } from '../components/ui';
import { colors, space } from '../theme';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  return (
    <Screen>
      <View style={styles.top}>
        <Caption style={styles.brand}>FINZERA</Caption>
        <Hero style={styles.hero}>Money,{"\n"}without the{'\n'}lecture.</Hero>
        <Body style={styles.sub}>
          Track spend, ask anything in plain English, stay on your soft-launch free plan.
        </Body>
      </View>
      <View style={styles.actions}>
        <Button label="Create account" onPress={() => navigation.navigate('Register')} />
        <View style={{ height: space.md }} />
        <Button label="Sign in" variant="secondary" onPress={() => navigation.navigate('Login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flex: 1, justifyContent: 'flex-end', paddingBottom: space.xxl },
  brand: { color: colors.mint, marginBottom: space.lg, letterSpacing: 2 },
  hero: { marginBottom: space.lg },
  sub: { color: colors.textSecondary, maxWidth: 320 },
  actions: { paddingBottom: space.xl },
});
