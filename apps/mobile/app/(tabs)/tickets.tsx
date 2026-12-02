import React, { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';
import { createQueueLessSocket } from '@queueless/api-client';
import { primitives, semanticColors } from '@queueless/design-tokens';
import { formatWaitMin, getAccessToken, mobileApi, WS_URL } from '@/lib/api';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

interface ActiveTicket {
  id: string;
  businessId: string;
  ticketCode: string;
  status: string;
  aheadCount: number;
  estimatedWaitSeconds: number;
  arrivalConfirmedAt: string | null;
  business: { name: string };
  counter: { name: string } | null;
}

export default function TicketsScreen() {
  const { user } = useMobileAuth();
  const [entries, setEntries] = useState<ActiveTicket[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setRefreshing(true);
    try {
      const res = await mobileApi.get<{ entries: ActiveTicket[] }>('/api/queues/mine/active');
      setEntries(res.entries);
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    let activeSocket: ReturnType<typeof createQueueLessSocket> | null = null;
    void (async () => {
      const token = await getAccessToken();
      if (!token) return;
      activeSocket = createQueueLessSocket(WS_URL, { accessToken: token });
      entries.forEach((e) => activeSocket?.emit('join:business', e.businessId));
      activeSocket.on('queue:snapshot', () => void load());
      activeSocket.on('queue:called', (p) => {
        Alert.alert('Sıra sizde!', `${p.businessName} — ${p.ticketCode}${p.counterName ? ` (${p.counterName})` : ''}`);
        void load();
      });
    })();
    return () => {
      activeSocket?.disconnect();
    };
  }, [user, entries.length, load]);

  const confirmArrival = async (entryId: string) => {
    try {
      let coords: { latitude?: number; longitude?: number } = {};
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      }
      await mobileApi.post(`/api/queues/entries/${entryId}/arrival`, coords);
      await load();
    } catch (e) {
      Alert.alert('Konum doğrulama', e instanceof Error ? e.message : 'İşlem başarısız');
    }
  };

  if (!user) {
    return (
      <View style={styles.centered}>
        <Text style={styles.empty}>Aktif biletlerinizi görmek için Profil sekmesinden giriş yapın.</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={entries}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={c.accentPrimary} />}
      ListEmptyComponent={<Text style={styles.empty}>Şu an aktif biletiniz yok.</Text>}
      renderItem={({ item }) => {
        const called = item.status === 'CALLED' || item.status === 'SERVING';
        return (
          <View style={[styles.ticket, called && styles.ticketCalled]}>
            <View style={styles.ticketHeader}>
              <Text style={styles.bizName}>{item.business.name}</Text>
              <View
                style={[
                  styles.pill,
                  { backgroundColor: called ? primitives.status.calledBg : primitives.status.waitingBg },
                ]}
              >
                <Text style={[styles.pillText, { color: called ? primitives.status.calledFg : primitives.status.waitingFg }]}>
                  {called ? (item.counter?.name ? `${item.counter.name} — Sıra sizde` : 'Sıra sizde') : `Önünüzde ${item.aheadCount} kişi`}
                </Text>
              </View>
            </View>

            <Text style={styles.code}>{item.ticketCode}</Text>
            <Text style={styles.eta}>
              {called ? 'Lütfen servis noktasına yaklaşın.' : `Tahmini bekleme: ${formatWaitMin(item.estimatedWaitSeconds)}`}
            </Text>

            <View style={styles.perforation} />

            <View style={styles.actions}>
              <TouchableOpacity
                disabled={Boolean(item.arrivalConfirmedAt)}
                onPress={() => void confirmArrival(item.id)}
                style={[styles.primaryBtn, item.arrivalConfirmedAt ? styles.disabledBtn : null]}
              >
                <Text style={styles.primaryBtnText}>
                  {item.arrivalConfirmedAt ? 'İşletmede onaylandı' : 'Geldiğimi onayla'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  await mobileApi.post(`/api/queues/entries/${item.id}/cancel`, {});
                  await load();
                }}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>Ayrıl</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  content: { padding: 16, gap: 14 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: c.bgCanvas },
  empty: { color: c.textMuted, textAlign: 'center', fontSize: 14, marginTop: 32 },
  ticket: {
    backgroundColor: c.bgSurface,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: 12,
    padding: 18,
  },
  ticketCalled: { borderColor: c.accentPrimary, borderLeftWidth: 4 },
  ticketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bizName: { fontSize: 15, fontWeight: '600', color: c.textSecondary },
  pill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '600' },
  code: { fontSize: 42, fontWeight: '800', color: c.textPrimary, marginTop: 8, fontVariant: ['tabular-nums'] },
  eta: { fontSize: 13, color: c.textSecondary, marginTop: 4 },
  perforation: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.borderStrong, marginVertical: 14 },
  actions: { flexDirection: 'row', gap: 10 },
  primaryBtn: { flex: 1, backgroundColor: c.accentPrimary, borderRadius: 8, paddingVertical: 11, alignItems: 'center' },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: c.onAccent, fontWeight: '600', fontSize: 13 },
  secondaryBtn: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  secondaryBtnText: { color: c.textPrimary, fontWeight: '500', fontSize: 13 },
});
