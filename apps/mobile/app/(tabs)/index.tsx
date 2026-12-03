import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  ImageSourcePropType,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { primitives, semanticColors } from '@queueless/design-tokens';
import { mobileApi } from '@/lib/api';

const c = semanticColors.light;

const VENUE_IMAGES: Record<string, ImageSourcePropType> = {
  bakery: require('../../assets/venues/bakery.jpg'),
  barber: require('../../assets/venues/barber.jpg'),
  repair: require('../../assets/venues/repair.jpg'),
  cafe: require('../../assets/venues/cafe.jpg'),
  'hafize-firin': require('../../assets/venues/bakery.jpg'),
  'mahmut-berber': require('../../assets/venues/barber.jpg'),
  'usta-tamirci': require('../../assets/venues/repair.jpg'),
};

const CAT_STYLES: Record<string, { bg: string; icon: keyof typeof Ionicons.glyphMap; color: string; short: string }> = {
  '': { bg: c.accentSoft, icon: 'sparkles', color: c.accentPrimary, short: 'Tümü' },
  bakery: { bg: primitives.pastel.bakery, icon: 'cafe', color: '#C25E1A', short: 'Fırın' },
  barber: { bg: primitives.pastel.barber, icon: 'cut', color: '#6D28D9', short: 'Berber' },
  clinic: { bg: primitives.pastel.clinic, icon: 'medkit', color: '#047857', short: 'Klinik' },
  cafe: { bg: primitives.pastel.cafe, icon: 'cafe-outline', color: '#D94326', short: 'Kafe' },
  restaurant: { bg: primitives.pastel.restaurant, icon: 'restaurant', color: '#D94326', short: 'Restoran' },
  repair: { bg: primitives.pastel.repair, icon: 'build', color: '#1D4ED8', short: 'Servis' },
};

interface BusinessRow {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  address: string | null;
  ratingAverage: number;
  ratingCount: number;
  waitingCount: number;
  estimatedWaitMinutes: number;
  distanceMeters: number | null;
  isQueueOpen: boolean;
  serviceMode: string;
  category: { slug: string; nameTr: string };
}

interface CategoryItem {
  id: string;
  slug: string;
  nameTr: string;
}

export default function DiscoverScreen() {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [businesses, setBusinesses] = useState<BusinessRow[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.granted) {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }

      const qp: string[] = [];
      if (selectedCat) qp.push(`category=${encodeURIComponent(selectedCat)}`);
      if (query.trim()) qp.push(`q=${encodeURIComponent(query.trim())}`);
      if (lat !== undefined && lng !== undefined) {
        qp.push(`lat=${encodeURIComponent(String(lat))}`);
        qp.push(`lng=${encodeURIComponent(String(lng))}`);
      }
      const queryString = qp.length > 0 ? `?${qp.join('&')}` : '';

      const [catRes, bizRes] = await Promise.all([
        mobileApi.get<{ categories: CategoryItem[] }>('/api/businesses/categories', { skipAuth: true }),
        mobileApi.get<{ businesses: BusinessRow[] }>(`/api/businesses${queryString}`, { skipAuth: true }),
      ]);
      setCategories(catRes.categories);
      setBusinesses(bizRes.businesses);
    } catch {
      // Keep existing state if API is offline
    } finally {
      setRefreshing(false);
    }
  }, [selectedCat, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const railCategories = [{ id: 'all', slug: '', nameTr: 'Tümü' }, ...categories.slice(0, 6)];

  return (
    <View style={styles.container}>
      <View style={styles.topPanel}>
        <View style={styles.searchPill}>
          <Ionicons name="search" size={18} color={c.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Fırın, berber, semt veya hizmet ara..."
            placeholderTextColor={c.textMuted}
            style={styles.searchInput}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRail}>
          {railCategories.map((cat) => {
            const active = selectedCat === cat.slug;
            const styleMeta = CAT_STYLES[cat.slug] ?? {
              bg: c.bgSubtle,
              icon: 'storefront-outline' as const,
              color: c.textPrimary,
              short: cat.nameTr.split(' ')[0],
            };
            return (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.8}
                onPress={() => setSelectedCat(cat.slug)}
                style={styles.catItem}
              >
                <View
                  style={[
                    styles.catTile,
                    { backgroundColor: active ? c.accentSoft : styleMeta.bg },
                    active && styles.catTileActive,
                  ]}
                >
                  <Ionicons
                    name={styleMeta.icon}
                    size={22}
                    color={active ? c.accentPrimary : styleMeta.color}
                  />
                </View>
                <Text style={[styles.catLabel, active && styles.catLabelActive]}>
                  {styleMeta.short}
                </Text>
                {active && <View style={styles.catUnderline} />}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={businesses}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={c.accentPrimary} />}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <Text style={styles.sectionHeading}>Şu an açık mekanlar ({businesses.length})</Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>İşletme bulunamadı. API sunucusunun çalıştığından emin olun.</Text>
        }
        renderItem={({ item }) => {
          const photo = VENUE_IMAGES[item.slug] ?? VENUE_IMAGES[item.category.slug] ?? VENUE_IMAGES.cafe;
          const isImmediate = item.waitingCount === 0;
          return (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push(`/business/${item.slug}`)}
              style={styles.card}
            >
              <View style={styles.photoWrap}>
                <Image source={photo} style={styles.photo} resizeMode="cover" />
                <View style={styles.liveChip}>
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: isImmediate ? primitives.status.live : '#F59E0B' },
                    ]}
                  />
                  <Text style={styles.liveChipText}>
                    {item.serviceMode === 'APPOINTMENT'
                      ? 'Randevulu'
                      : isImmediate
                        ? 'Hemen sıra sizde'
                        : `~${item.estimatedWaitMinutes} dk · ${item.waitingCount} kişi`}
                  </Text>
                </View>
                <View style={styles.ratingChip}>
                  <Ionicons name="star" size={12} color="#F59E0B" />
                  <Text style={styles.ratingText}>{item.ratingAverage.toFixed(1)}</Text>
                </View>
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.bizName}>{item.name}</Text>
                <Text style={styles.bizMeta}>
                  {item.category.nameTr}
                  {item.distanceMeters !== null ? ` · ${item.distanceMeters} m` : ''}
                  {` · ${item.ratingCount} yorum`}
                </Text>
                {item.address ? (
                  <Text numberOfLines={1} style={styles.bizAddress}>
                    {item.address}
                  </Text>
                ) : null}

                <View style={styles.cardActions}>
                  <View style={styles.primaryPill}>
                    <Text style={styles.primaryPillText}>
                      {item.serviceMode === 'APPOINTMENT' ? 'Randevu Al' : 'Hemen Sıraya Gir'}
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  topPanel: {
    backgroundColor: c.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: c.borderSubtle,
    paddingTop: 12,
    paddingBottom: 6,
  },
  searchPill: {
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.bgCanvas,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: c.textPrimary, padding: 0 },
  catRail: { paddingHorizontal: 14, paddingTop: 14, gap: 14 },
  catItem: { alignItems: 'center', paddingBottom: 8 },
  catTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  catTileActive: { borderColor: c.accentPrimary },
  catLabel: { marginTop: 6, fontSize: 12, fontWeight: '600', color: c.textSecondary },
  catLabelActive: { color: c.accentPrimary, fontWeight: '700' },
  catUnderline: {
    marginTop: 5,
    width: 24,
    height: 2.5,
    borderRadius: 99,
    backgroundColor: c.accentPrimary,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: c.textPrimary,
    marginBottom: 12,
  },
  listContent: { padding: 16, paddingBottom: 110 },
  card: {
    backgroundColor: c.bgSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    overflow: 'hidden',
    marginBottom: 16,
  },
  photoWrap: { position: 'relative', height: 168, width: '100%' },
  photo: { width: '100%', height: '100%' },
  liveChip: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: { width: 7, height: 7, borderRadius: 99 },
  liveChipText: { fontSize: 11, fontWeight: '700', color: c.textPrimary },
  ratingChip: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  ratingText: { fontSize: 11, fontWeight: '800', color: c.textPrimary },
  cardBody: { padding: 16 },
  bizName: { fontSize: 17, fontWeight: '800', color: c.textPrimary },
  bizMeta: { fontSize: 12, color: c.textSecondary, marginTop: 3 },
  bizAddress: { fontSize: 12, color: c.textMuted, marginTop: 4 },
  cardActions: { marginTop: 14, flexDirection: 'row' },
  primaryPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: c.accentPrimary,
    borderRadius: 999,
    paddingVertical: 11,
  },
  primaryPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  empty: { textAlign: 'center', color: c.textMuted, marginTop: 40, fontSize: 13 },
});
