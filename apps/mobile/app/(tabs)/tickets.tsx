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
        Alert.alert(
          'Sıra sizde!',
          `${p.businessName} — ${p.ticketCode}${p.counterName ? ` (${p.counterName})` : ''}`,
        );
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
        const stepIdx = called ? 2 : item.aheadCount <= 2 ? 1 : 0;
        const bannerColor = called ? primitives.status.live : c.accentPrimary;

        return (
          <View style={styles.ticket}>
            <View style={[styles.banner, { backgroundColor: bannerColor }]}>
              <View>
                <Text style={styles.bannerBiz}>{item.business.name}</Text>
                <Text style={styles.bannerHeadline}>
                  {called
                    ? item.counter?.name
                      ? `Sıra sizde · ${item.counter.name}`
                      : 'Sıra sizde!'
                    : item.aheadCount === 0
                      ? 'Sıradaki sizsiniz'
                      : `Önünüzde ${item.aheadCount} kişi`}
                </Text>
              </View>
              <View style={styles.bannerChip}>
                <Text style={styles.bannerChipText}>
                  {called ? 'Şimdi' : formatWaitMin(item.estimatedWaitSeconds)}
                </Text>
              </View>
            </View>

            <View style={styles.body}>
              <Text style={styles.codeLabel}>Bilet numaranız</Text>
              <Text style={styles.code}>{item.ticketCode}</Text>

              <View style={styles.stepper}>
                {['Sırada', 'Yaklaşıyor', 'Çağrıldı', 'Bitti'].map((label, i) => {
                  const active = i <= stepIdx;
                  return (
                    <View key={label} style={styles.stepCol}>
                      <View
                        style={[
                          styles.stepBar,
                          { backgroundColor: active ? bannerColor : c.borderSubtle },
                        ]}
                      />
                      <Text style={[styles.stepText, active && styles.stepTextActive]}>{label}</Text>
                    </View>
                  );
                })}
              </View>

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
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  content: { padding: 16, paddingBottom: 110, gap: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: c.bgCanvas },
  empty: { color: c.textMuted, textAlign: 'center', fontSize: 14, marginTop: 32 },
  ticket: {
    backgroundColor: c.bgSurface,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    borderRadius: 24,
    overflow: 'hidden',
  },
  banner: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerBiz: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.88)' },
  bannerHeadline: { fontSize: 16, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  bannerChip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  bannerChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  body: { padding: 18 },
  codeLabel: { fontSize: 12, color: c.textMuted, fontWeight: '500' },
  code: { fontSize: 42, fontWeight: '800', color: c.textPrimary, marginTop: 2, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', gap: 8, marginTop: 16 },
  stepCol: { flex: 1 },
  stepBar: { height: 5, borderRadius: 99 },
  stepText: { fontSize: 10, color: c.textMuted, marginTop: 6 },
  stepTextActive: { color: c.textPrimary, fontWeight: '700' },
  perforation: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: c.borderStrong, marginVertical: 16 },
  actions: { flexDirection: 'row', gap: 10 },
  primaryBtn: { flex: 1, backgroundColor: c.accentPrimary, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: c.onAccent, fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.bgCanvas,
    borderRadius: 999,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  secondaryBtnText: { color: c.textPrimary, fontWeight: '600', fontSize: 13 },
});
