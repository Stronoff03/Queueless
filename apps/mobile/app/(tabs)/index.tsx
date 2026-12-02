import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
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
import { primitives, semanticColors } from '@queueless/design-tokens';
import { mobileApi } from '@/lib/api';

const c = semanticColors.light;

interface BusinessRow {
  id: string;
  slug: string;
  name: string;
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

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="İşletme veya hizmet ara..."
          placeholderTextColor={c.textMuted}
          style={styles.searchInput}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <TouchableOpacity
            onPress={() => setSelectedCat('')}
            style={[styles.chip, selectedCat === '' && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedCat === '' && styles.chipTextActive]}>Tümü</Text>
          </TouchableOpacity>
          {categories.map((cat) => {
            const active = selectedCat === cat.slug;
            return (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setSelectedCat(cat.slug)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cat.nameTr}</Text>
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
        ListEmptyComponent={
          <Text style={styles.empty}>İşletme bulunamadı. API sunucusunun çalıştığından emin olun.</Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => router.push(`/business/${item.slug}`)}
            style={styles.row}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.bizName}>{item.name}</Text>
              <Text style={styles.bizMeta}>
                {item.category.nameTr}
                {item.distanceMeters !== null ? ` • ${item.distanceMeters} m` : ''}
                {` • ★ ${item.ratingAverage.toFixed(1)}`}
              </Text>
              {item.address ? <Text style={styles.bizAddress}>{item.address}</Text> : null}
            </View>

            <View
              style={[
                styles.badge,
                {
                  backgroundColor: item.waitingCount === 0 ? primitives.status.completedBg : primitives.status.waitingBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: item.waitingCount === 0 ? primitives.status.completedFg : primitives.status.waitingFg,
                  },
                ]}
              >
                {item.serviceMode === 'APPOINTMENT'
                  ? 'Randevulu'
                  : item.waitingCount === 0
                    ? 'Sıra yok'
                    : `${item.waitingCount} kişi • ~${item.estimatedWaitMinutes} dk`}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas },
  searchWrap: { backgroundColor: c.bgSurface, borderBottomWidth: 1, borderBottomColor: c.borderSubtle, padding: 14, gap: 10 },
  searchInput: {
    backgroundColor: c.bgCanvas,
    borderWidth: 1,
    borderColor: c.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: c.textPrimary,
  },
  chipsRow: { gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: c.borderSubtle,
    backgroundColor: c.bgSurface,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: c.textPrimary, borderColor: c.textPrimary },
  chipText: { fontSize: 12, fontWeight: '500', color: c.textSecondary },
  chipTextActive: { color: c.bgSurface },
  listContent: { padding: 14 },
  row: {
    backgroundColor: c.bgSurface,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bizName: { fontSize: 15, fontWeight: '700', color: c.textPrimary },
  bizMeta: { fontSize: 12, color: c.textSecondary, marginTop: 3 },
  bizAddress: { fontSize: 11, color: c.textMuted, marginTop: 2 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  empty: { textAlign: 'center', color: c.textMuted, marginTop: 40, fontSize: 13 },
});
