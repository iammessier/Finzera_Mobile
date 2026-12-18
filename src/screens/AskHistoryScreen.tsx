import React, { useCallback, useState } from 'react';
import { View, StyleSheet, FlatList, Alert, RefreshControl } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Title, Body, Caption, Button, Chip, EmptyState, LoadingBlock } from '../components/ui';
import { getAskHistory, sendAskFeedback, type AskHistoryItem } from '../api/nl2sql';
import { errorMessage } from '../api/client';
import { shortDate } from '../utils/format';
import { colors, space } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'AskHistory'>;

const PAGE = 20;

export function AskHistoryScreen({ navigation }: Props) {
  const [items, setItems] = useState<AskHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [voted, setVoted] = useState<Record<string, boolean>>({});

  const load = useCallback(async (offset: number) => {
    try {
      const res = await getAskHistory(PAGE, offset);
      const rows = res.data || [];
      setItems((prev) => (offset === 0 ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE);
    } catch (e) {
      if (offset === 0) setItems([]);
      Alert.alert('History unavailable', errorMessage(e, 'Could not load history'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(0);
    }, [load])
  );

  const vote = async (item: AskHistoryItem, helpful: boolean) => {
    setVoted((v) => ({ ...v, [item.traceId]: helpful }));
    try {
      await sendAskFeedback({ traceId: item.traceId, helpful });
    } catch (e) {
      setVoted((v) => {
        const next = { ...v };
        delete next[item.traceId];
        return next;
      });
      Alert.alert('Feedback failed', errorMessage(e, 'Could not send feedback'));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        <Title style={{ marginTop: space.md }}>Ask history</Title>
        <Caption style={{ marginTop: space.sm }}>
          Rate answers so Finzera learns which ones were right.
        </Caption>
      </View>
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.traceId}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load(0);
              }}
              tintColor={colors.mint}
            />
          }
          onEndReached={() => {
            if (hasMore) load(items.length);
          }}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <EmptyState
              title="No questions yet"
              subtitle="Questions you ask will show up here once the server records them."
            />
          }
          renderItem={({ item }) => {
            const v = voted[item.traceId];
            return (
              <View style={styles.row}>
                <Body style={{ fontWeight: '600' }}>{item.naturalQuery}</Body>
                <Caption>
                  {shortDate(item.createdAt)}
                  {item.executionSuccess === false ? ' · failed' : ''}
                  {item.cacheHit ? ' · cached' : ''}
                </Caption>
                {item.errorMessage ? (
                  <Caption style={{ color: colors.coral }}>{item.errorMessage}</Caption>
                ) : null}
                <View style={styles.votes}>
                  <Chip
                    label="👍 Helpful"
                    tone="mint"
                    active={v === true}
                    onPress={() => v === undefined && vote(item, true)}
                  />
                  <Chip
                    label="👎 Wrong"
                    tone="coral"
                    active={v === false}
                    onPress={() => v === undefined && vote(item, false)}
                  />
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm },
  list: { paddingHorizontal: space.xl, paddingBottom: space.xxxl },
  row: {
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: space.xs,
  },
  votes: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
});
