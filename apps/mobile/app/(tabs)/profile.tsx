import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { semanticColors } from '@queueless/design-tokens';
import { useMobileAuth } from '@/providers/auth-provider';

const c = semanticColors.light;

export default function ProfileScreen() {
  const { user, login, logout } = useMobileAuth();
  const [email, setEmail] = useState('customer@test.com');
  const [password, setPassword] = useState('123456');
  const [busy, setBusy] = useState(false);

  const handleLogin = async () => {
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (e) {
      Alert.alert('Giriş hatası', e instanceof Error ? e.message : 'Giriş yapılamadı');
    } finally {
      setBusy(false);
    }
  };

  if (user) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>{user.name}</Text>
          <Text style={styles.sub}>{user.email}</Text>
          <Text style={styles.roleBadge}>{user.role}</Text>
          <TouchableOpacity onPress={logout} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Çıkış yap</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>QueueLess hesabına giriş yap</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="E-posta"
          style={styles.input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Parola"
          style={styles.input}
        />
        <TouchableOpacity disabled={busy} onPress={handleLogin} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{busy ? 'Giriş yapılıyor...' : 'Giriş yap'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bgCanvas, padding: 16 },
  card: { backgroundColor: c.bgSurface, borderWidth: 1, borderColor: c.borderSubtle, borderRadius: 12, padding: 18, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
  sub: { fontSize: 13, color: c.textSecondary },
  roleBadge: { alignSelf: 'flex-start', backgroundColor: c.accentSoft, color: c.accentPrimary, fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  input: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: c.textPrimary, backgroundColor: c.bgCanvas },
  primaryBtn: { backgroundColor: c.accentPrimary, borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: c.onAccent, fontWeight: '600', fontSize: 14 },
  secondaryBtn: { borderWidth: 1, borderColor: c.borderStrong, borderRadius: 8, paddingVertical: 11, alignItems: 'center', marginTop: 8 },
  secondaryBtnText: { color: c.textPrimary, fontWeight: '500', fontSize: 14 },
});
