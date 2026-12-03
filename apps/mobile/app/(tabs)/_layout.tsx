import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { semanticColors } from '@queueless/design-tokens';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

interface FloatingTabBarProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors: Record<
    string,
    { options?: { title?: string; href?: string | null } }
  >;
  navigation: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented?: boolean;
    };
    navigate: (name: string) => void;
  };
}

function FloatingPillTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const visibleRoutes = state.routes.filter((route) => {
    const opts = descriptors[route.key]?.options as { href?: string | null } | undefined;
    return opts?.href !== null;
  });

  const activeRouteKey = state.routes[state.index]?.key;
  const activeVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((r) => r.key === activeRouteKey),
  );

  const [barWidth, setBarWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const tabWidth = visibleRoutes.length > 0 && barWidth > 0 ? (barWidth - 12) / visibleRoutes.length : 0;

  useEffect(() => {
    if (tabWidth <= 0) return;
    Animated.spring(translateX, {
      toValue: activeVisibleIndex * tabWidth,
      stiffness: 460,
      damping: 36,
      mass: 0.75,
      useNativeDriver: true,
    }).start();
  }, [activeVisibleIndex, tabWidth, translateX]);

  const onLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const iconFor = (name: string, focused: boolean): keyof typeof Ionicons.glyphMap => {
    switch (name) {
      case 'index':
        return focused ? 'compass' : 'compass-outline';
      case 'tickets':
        return focused ? 'ticket' : 'ticket-outline';
      case 'scan':
        return focused ? 'qr-code' : 'qr-code-outline';
      case 'owner':
        return focused ? 'layers' : 'layers-outline';
      default:
        return focused ? 'person' : 'person-outline';
    }
  };

  return (
    <View style={styles.outerWrap} pointerEvents="box-none">
      <View style={styles.pillBar} onLayout={onLayout}>
        {tabWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeCapsule,
              {
                width: tabWidth,
                transform: [{ translateX }],
              },
            ]}
          />
        )}
        {visibleRoutes.map((route) => {
          const isFocused = route.key === activeRouteKey;
          const opts = descriptors[route.key]?.options;
          const label = typeof opts?.title === 'string' ? opts.title : route.name;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              style={styles.tabItem}
            >
              <Ionicons
                name={iconFor(route.name, isFocused)}
                size={20}
                color={isFocused ? c.accentPrimary : c.textSecondary}
              />
              <Text
                numberOfLines={1}
                style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { user } = useMobileAuth();
  const isOwner = user?.role === 'BUSINESS_OWNER' || user?.role === 'ADMIN';

  return (
    <Tabs
      tabBar={(props) => <FloatingPillTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: c.bgSurface,
          borderBottomColor: c.borderSubtle,
          borderBottomWidth: 1,
        },
        headerTitleStyle: { fontWeight: '800', color: c.textPrimary, fontSize: 18 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Keşfet', headerTitle: 'QueueLess' }} />
      <Tabs.Screen name="tickets" options={{ title: 'Biletler' }} />
      <Tabs.Screen name="scan" options={{ title: 'QR Tara' }} />
      <Tabs.Screen
        name="owner"
        options={{
          title: 'İşletme',
          href: isOwner ? '/owner' : null,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.bgSurface,
    borderRadius: 999,
    padding: 6,
    borderWidth: 1,
    borderColor: c.borderSubtle,
    shadowColor: '#171412',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
  activeCapsule: {
    position: 'absolute',
    left: 6,
    top: 6,
    bottom: 6,
    borderRadius: 999,
    backgroundColor: c.accentSoft,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 2,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: c.textSecondary,
  },
  tabLabelActive: {
    color: c.accentPrimary,
    fontWeight: '700',
  },
});
