import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { semanticColors } from '@queueless/design-tokens';
import { mobileApi } from '@/lib/api';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

interface Product {
  id: string;
  name: string;
  price: string;
  durationMinutes: number;
}

interface BusinessDetail {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  waitingCount: number;
  products: Product[];
}

export default function BusinessDetailMobileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useMobileAuth();
  const [business, setBusiness] = useState<BusinessDetail | null>(null);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!slug) return;
    mobileApi
      .get<{ business: BusinessDetail }>(`/api/businesses/${slug}`, { skipAuth: true })
      .then((res) => setBusiness(res.business))
      .catch(() => Alert.alert('Hata', 'İşletme bilgisi alınamadı'));
  }, [slug]);

  const joinQueue = async () => {
    if (!business) return;
    if (!user) {
      Alert.alert('Giriş gerekli', 'Sıraya katılmak için önce Profil sekmesinden giriş yapın.');
      return;
    }
    setBusy(true);
    try {
      const items = Object.entries(selected)
        .filter(([, q]) => q > 0)
        .map(([productId, quantity]) => ({ productId, quantity }));
      await mobileApi.post(`/api/queues/${business.id}/join`, { items, paymentMethod: 'PAY_AT_STORE' });
      router.replace('/(tabs)/tickets');
    } catch (e) {
      Alert.alert('Sıraya katılınamadı', e instanceof Error ? e.message : 'Hata oluştu');
    } finally {
      setBusy(false);
    }
  };

  if (!business) {
    return (
      <View style={styles.centered}>
        <Text style={styles.sub}>Yükleniyor...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>{business.name}</Text>
        {business.description ? <Text style={styles.sub}>{business.description}</Text> : null}
        <Text style={styles.waitBadge}>{business.waitingCount} kişi bekliyor</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Ürün ve hizmet seçin (isteğe bağlı)</Text>
        {business.products.map((p) => {
          const active = (selected[p.id] ?? 0) > 0;
          return (
            <TouchableOpacity
              key={p.id}
              onPress={() => setSelected((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))}
              style={[styles.prodRow, active && styles.prodRowActive]}
            >
              <Text style={styles.prodName}>{p.name}</Text>
              <Text style={styles.prodPrice}>₺{Number(p.price).toFixed(2)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity disabled={busy} onPress={joinQueue} style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>{busy ? 'Katılınıyor...' : 'Canlı sıraya katıl'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  content: { padding: 16, gap: 14 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.bgCanvas },
  card: { backgroundColor: c.bgSurface, borderWidth: 1, borderColor: c.borderSubtle, borderRadius: 12, padding: 16, gap: 8 },
  title: { fontSize: 20, fontWeight: '700', color: c.textPrimary },
  sub: { fontSize: 13, color: c.textSecondary },
  waitBadge: { alignSelf: 'flex-start', backgroundColor: c.accentSoft, color: c.accentPrimary, fontSize: 12, fontWeight: '600', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, marginTop: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: c.textPrimary, marginBottom: 4 },
  prodRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: c.borderSubtle },
  prodRowActive: { borderColor: c.accentPrimary, backgroundColor: c.accentSoft },
  prodName: { fontSize: 14, fontWeight: '500', color: c.textPrimary },
  prodPrice: { fontSize: 13, fontWeight: '700', color: c.textPrimary },
  primaryBtn: { backgroundColor: c.accentPrimary, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: c.onAccent, fontWeight: '600', fontSize: 15 },
});
