import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { semanticColors } from '@queueless/design-tokens';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

export default function TabsLayout() {
  const { user } = useMobileAuth();
  const isOwner = user?.role === 'BUSINESS_OWNER' || user?.role === 'ADMIN';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.accentPrimary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: {
          backgroundColor: c.bgSurface,
          borderTopColor: c.borderSubtle,
          borderTopWidth: 1,
          elevation: 0,
        },
        headerStyle: {
          backgroundColor: c.bgSurface,
          borderBottomColor: c.borderSubtle,
          borderBottomWidth: 1,
        },
        headerTitleStyle: { fontWeight: '700', color: c.textPrimary },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Keşfet',
          tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'Biletlerim',
          tabBarIcon: ({ color, size }) => <Ionicons name="ticket-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'QR tara',
          tabBarIcon: ({ color, size }) => <Ionicons name="qr-code-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="owner"
        options={{
          title: 'İşletme',
          href: isOwner ? '/owner' : null,
          tabBarIcon: ({ color, size }) => <Ionicons name="layers-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
