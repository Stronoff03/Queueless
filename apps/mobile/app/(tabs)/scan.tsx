import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { semanticColors } from '@queueless/design-tokens';

const c = semanticColors.light;

export default function QrScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  if (!permission) {
    return <View style={styles.centered} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>QR kod tarayıcı</Text>
        <Text style={styles.desc}>İşletmedeki QueueLess QR kodunu taramak için kamera izni verin.</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.btn}>
          <Text style={styles.btnText}>Kamera izni ver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarcode = ({ data }: { data: string }) => {
    if (scanned) return;
    const match = data.match(/\/(?:q|a|b)\/([a-z0-9-]+)/i);
    if (match?.[1]) {
      setScanned(true);
      router.push(`/business/${match[1]}`);
      setTimeout(() => setScanned(false), 2000);
    }
  };

  return (
    <View style={styles.cameraWrap}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={handleBarcode}
      />
      <View style={styles.overlay}>
        <View style={styles.frame} />
        <Text style={styles.hint}>İşletme QR kodunu çerçevenin içine hizalayın</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: c.bgCanvas, gap: 12 },
  title: { fontSize: 18, fontWeight: '700', color: c.textPrimary },
  desc: { fontSize: 14, color: c.textSecondary, textAlign: 'center' },
  btn: { backgroundColor: c.accentPrimary, borderRadius: 8, paddingHorizontal: 20, paddingVertical: 12, marginTop: 6 },
  btnText: { color: c.onAccent, fontWeight: '600' },
  cameraWrap: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  frame: { width: 230, height: 230, borderWidth: 2, borderColor: '#14B8A6', borderRadius: 16 },
  hint: { color: '#fff', backgroundColor: 'rgba(14,17,22,0.75)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, fontSize: 13 },
});
