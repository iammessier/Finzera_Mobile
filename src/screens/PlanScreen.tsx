import React, { useCallback, useState } from 'react';
import { View, StyleSheet, ScrollView, Alert, Linking } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Card, Button, Micro, LoadingBlock } from '../components/ui';
import { getPlan, startCheckout, type PlanStatus } from '../api/billing';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'Plan'>;

const PLANS = [
  { id: 'free', name: 'Free', perks: ['20 Ask questions a day', 'Up to 3 people'] },
  { id: 'pro', name: 'Pro', perks: ['500 Ask questions a day', 'Up to 25 people'] },
];

function limitText(n: number | null, unit: string) {
  return n == null ? `Unlimited ${unit}` : `${n} ${unit}`;
}

export function PlanScreen({ navigation }: Props) {
  const { activeWorkspaceId } = useAuth();
  const [status, setStatus] = useState<PlanStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Reload on focus, so the new plan shows after returning from Stripe.
  useFocusEffect(
    useCallback(() => {
      getPlan()
        .then(setStatus)
        .catch((e) => Alert.alert('Plan unavailable', errorMessage(e, 'Could not load plan')))
        .finally(() => setLoading(false));
    }, [])
  );

  const upgrade = async () => {
    if (!activeWorkspaceId) {
      Alert.alert('No workspace', 'Sign out and back in, then try again.');
      return;
    }
    setBusy(true);
    try {
      const { url } = await startCheckout(activeWorkspaceId);
      await Linking.openURL(url);
    } catch (e) {
      Alert.alert('Upgrade failed', errorMessage(e, 'Could not start checkout'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Plan</Title>
        {loading ? (
          <LoadingBlock />
        ) : status ? (
          <>
            <Card style={{ marginTop: space.lg }}>
              <Micro>Current plan</Micro>
              <Title style={{ marginTop: space.sm, textTransform: 'capitalize' }}>{status.plan}</Title>
              <Caption style={{ marginTop: space.sm }}>
                {limitText(status.limits.nl2sqlQueriesPerDay, 'Ask questions a day')}
              </Caption>
              <Caption>{limitText(status.limits.maxSeats, 'people')}</Caption>
              {!status.limits.aiEnabled ? (
                <Caption style={{ color: colors.amber }}>Ask is off on this plan</Caption>
              ) : null}
            </Card>

            {PLANS.map((p) => (
              <Card
                key={p.id}
                style={{
                  marginTop: space.md,
                  borderColor: status.plan === p.id ? colors.mint : colors.border,
                }}
              >
                <Body style={{ fontWeight: '700' }}>{p.name}</Body>
                {p.perks.map((perk) => (
                  <Caption key={perk} style={{ marginTop: space.xs }}>
                    • {perk}
                  </Caption>
                ))}
              </Card>
            ))}

            {status.plan === 'free' ? (
              <View style={{ marginTop: space.xl }}>
                <Button label="Upgrade to Pro" onPress={upgrade} loading={busy} />
                <Caption style={{ marginTop: space.sm, textAlign: 'center' }}>
                  Opens Stripe checkout in your browser. Only owners and admins can upgrade.
                </Caption>
              </View>
            ) : null}
          </>
        ) : (
          <Caption style={{ marginTop: space.lg }}>Could not load your plan.</Caption>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxxl },
});
