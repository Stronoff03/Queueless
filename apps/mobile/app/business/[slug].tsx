import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  ImageSourcePropType,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { semanticColors } from '@queueless/design-tokens';
import { mobileApi } from '@/lib/api';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

const VENUE_IMAGES: Record<string, ImageSourcePropType> = {
  'hafize-firin': require('../../assets/venues/bakery.jpg'),
  'mahmut-berber': require('../../assets/venues/barber.jpg'),
  'usta-tamirci': require('../../assets/venues/repair.jpg'),
  bakery: require('../../assets/venues/bakery.jpg'),
  barber: require('../../assets/venues/barber.jpg'),
  repair: require('../../assets/venues/repair.jpg'),
  cafe: require('../../assets/venues/cafe.jpg'),
};

interface Product {
  id: string;
  name: string;
  price: string;
  durationMinutes: number;
}

interface BusinessDetail {
  id: string;
  slug?: string;
  name: string;
  description: string | null;
  address: string | null;
  waitingCount: number;
  category?: { slug?: string; nameTr?: string };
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

  const photo =
    (slug ? VENUE_IMAGES[slug] : undefined) ??
    (business.category?.slug ? VENUE_IMAGES[business.category.slug] : undefined) ??
    VENUE_IMAGES.cafe;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.heroCard}>
        <Image source={photo} style={styles.heroPhoto} resizeMode="cover" />
        <View style={styles.heroBody}>
          <Text style={styles.title}>{business.name}</Text>
          {business.description ? <Text style={styles.sub}>{business.description}</Text> : null}
          <View style={styles.waitBadge}>
            <View style={styles.waitDot} />
            <Text style={styles.waitBadgeText}>
              {business.waitingCount === 0 ? 'Hemen sıra sizde' : `${business.waitingCount} kişi sırada`}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Ürün ve hizmet seçin (isteğe bağlı)</Text>
        {business.products.map((p) => {
          const active = (selected[p.id] ?? 0) > 0;
          return (
            <TouchableOpacity
              key={p.id}
              activeOpacity={0.8}
              onPress={() => setSelected((prev) => ({ ...prev, [p.id]: prev[p.id] ? 0 : 1 }))}
              style={[styles.prodRow, active && styles.prodRowActive]}
            >
              <View style={styles.prodLeft}>
                <View style={[styles.checkCircle, active && styles.checkCircleActive]}>
                  {active && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                </View>
                <Text style={styles.prodName}>{p.name}</Text>
              </View>
              <Text style={styles.prodPrice}>₺{Number(p.price).toFixed(2)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TouchableOpacity disabled={busy} activeOpacity={0.85} onPress={joinQueue} style={styles.primaryBtn}>
        <Text style={styles.primaryBtnText}>{busy ? 'Katılınıyor...' : 'Hemen Sıraya Gir'}</Text>
        <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.bgCanvas },
  heroCard: {
    backgroundColor: c.bgSurface,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    borderRadius: 24,
    overflow: 'hidden',
  },
  heroPhoto: { width: '100%', height: 180 },
  heroBody: { padding: 18, gap: 8 },
  card: {
    backgroundColor: c.bgSurface,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  title: { fontSize: 22, fontWeight: '800', color: c.textPrimary },
  sub: { fontSize: 13, color: c.textSecondary, lineHeight: 19 },
  waitBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 4,
  },
  waitDot: { width: 7, height: 7, borderRadius: 99, backgroundColor: c.accentPrimary },
  waitBadgeText: { color: c.accentPrimary, fontSize: 12, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: c.textPrimary, marginBottom: 2 },
  prodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.borderSubtle,
  },
  prodRowActive: { borderColor: c.accentPrimary, backgroundColor: c.accentSoft },
  prodLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: c.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: { backgroundColor: c.accentPrimary, borderColor: c.accentPrimary },
  prodName: { fontSize: 14, fontWeight: '600', color: c.textPrimary },
  prodPrice: { fontSize: 13, fontWeight: '800', color: c.textPrimary },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: c.accentPrimary,
    borderRadius: 999,
    paddingVertical: 15,
  },
  primaryBtnText: { color: c.onAccent, fontWeight: '700', fontSize: 15 },
});
