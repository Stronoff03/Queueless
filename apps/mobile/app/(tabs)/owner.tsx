import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { QueueSnapshotPayload } from '@queueless/shared';
import { semanticColors } from '@queueless/design-tokens';
import { mobileApi } from '@/lib/api';

const c = semanticColors.light;

export default function OwnerMobileScreen() {
  const [businessId, setBusinessId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<QueueSnapshotPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const bizRes = await mobileApi.get<{ businesses: Array<{ id: string }> }>('/api/businesses/mine');
      const first = bizRes.businesses[0];
      if (!first) return;
      setBusinessId(first.id);
      const snapRes = await mobileApi.get<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${first.id}/snapshot`);
      setSnapshot(snapRes.snapshot);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const callNext = async () => {
    if (!businessId) return;
    try {
      const res = await mobileApi.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${businessId}/call-next`, {});
      setSnapshot(res.snapshot);
    } catch (e) {
      Alert.alert('Sıra', e instanceof Error ? e.message : 'Çağrı yapılamadı');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerCard}>
        <Text style={styles.title}>{snapshot?.businessName ?? 'İşletme sırası'}</Text>
        <Text style={styles.sub}>
          {snapshot?.servingCount ?? 0} aktif servis • {snapshot?.waitingCount ?? 0} kişi bekliyor
        </Text>
        <TouchableOpacity onPress={callNext} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Sıradakini çağır</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={snapshot?.entries ?? []}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={c.accentPrimary} />}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        renderItem={({ item }) => (
          <View style={[styles.row, item.status === 'SERVING' && styles.rowServing]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.code}>
                {item.ticketCode} — {item.customerName}
              </Text>
              <Text style={styles.sub}>{item.itemSummary ?? item.status}</Text>
            </View>
            {item.status === 'SERVING' ? (
              <TouchableOpacity
                onPress={async () => {
                  const res = await mobileApi.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/entries/${item.id}/complete`, {});
                  setSnapshot(res.snapshot);
                }}
                style={styles.smallPrimary}
              >
                <Text style={styles.smallPrimaryText}>Tamamla</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={async () => {
                  if (!businessId) return;
                  const res = await mobileApi.post<{ snapshot: QueueSnapshotPayload }>(`/api/queues/${businessId}/call-next`, {
                    entryId: item.id,
                  });
                  setSnapshot(res.snapshot);
                }}
                style={styles.smallSecondary}
              >
                <Text style={styles.smallSecondaryText}>Çağır</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  headerCard: { backgroundColor: c.bgSurface, borderBottomWidth: 1, borderBottomColor: c.borderSubtle, padding: 16, gap: 8 },
  title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
  sub: { fontSize: 12, color: c.textSecondary },
  primaryBtn: { backgroundColor: c.accentPrimary, borderRadius: 8, paddingVertical: 12, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: c.onAccent, fontWeight: '600', fontSize: 14 },
  row: { backgroundColor: c.bgSurface, borderWidth: 1, borderColor: c.borderSubtle, borderRadius: 10, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowServing: { borderLeftWidth: 4, borderLeftColor: c.accentPrimary },
  code: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
  smallPrimary: { backgroundColor: c.accentPrimary, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 7 },
  smallPrimaryText: { color: c.onAccent, fontSize: 12, fontWeight: '600' },
  smallSecondary: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 7 },
  smallSecondaryText: { color: c.textPrimary, fontSize: 12, fontWeight: '500' },
});
