import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MobileAuthProvider } from '@/providers/auth-provider';
import { semanticColors } from '@queueless/design-tokens';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MobileAuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: semanticColors.light.bgSurface },
            headerTintColor: semanticColors.light.textPrimary,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: semanticColors.light.bgCanvas },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="business/[slug]" options={{ title: 'İşletme detayı' }} />
        </Stack>
      </MobileAuthProvider>
    </SafeAreaProvider>
  );
}
