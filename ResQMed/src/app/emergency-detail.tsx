import { useLocalSearchParams, useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useCallback, useRef, useState } from "react";
import {
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { saveEmergencyPhoto, saveEmergencyReport } from "@/services/local-files";

export default function EmergencyDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    facilityId?: string;
    facilityName?: string;
    latitude?: string;
    longitude?: string;
  }>();
  const cameraRef = useRef<CameraView>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const openCamera = useCallback(async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        setMessage("Izin kamera ditolak. Foto bukti bersifat opsional.");
        return;
      }
    }

    setCameraOpen(true);
  }, [cameraPermission?.granted, requestCameraPermission]);

  const takePhoto = useCallback(async () => {
    if (!cameraRef.current || !cameraReady) {
      return;
    }

    try {
      const picture = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        base64: false,
      });
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const savedUri = await saveEmergencyPhoto(
        picture.uri,
        `evidence-${timestamp}.jpg`,
      );
      setPhotoUri(savedUri);
      setCameraOpen(false);
      setMessage("Foto disimpan ke documentDirectory.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan foto.",
      );
    }
  }, [cameraReady]);

  const saveReport = useCallback(async () => {
    try {
      const createdAt = new Date().toISOString();
      const latitude = params.latitude ? Number(params.latitude) : null;
      const longitude = params.longitude ? Number(params.longitude) : null;
      await saveEmergencyReport({
        facilityId: params.facilityId ?? "unknown",
        facilityName: params.facilityName ?? "Fasilitas Darurat",
        note,
        latitude: Number.isFinite(latitude) ? latitude : null,
        longitude: Number.isFinite(longitude) ? longitude : null,
        photoUri,
        createdAt,
      });
      setMessage("Laporan tersimpan offline.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan laporan.",
      );
    }
  }, [note, params.facilityId, params.facilityName, params.latitude, params.longitude, photoUri]);

  if (cameraOpen) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          onCameraReady={() => setCameraReady(true)}
          onMountError={(event) => setMessage(event.message || "Kamera gagal dimuat")}
        />
        <View style={styles.cameraActions}>
          <Button title="Ambil Foto" onPress={() => void takePhoto()} />
          <Button
            title="Batal"
            color="#b91c1c"
            onPress={() => setCameraOpen(false)}
          />
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Laporkan Kondisi Darurat</Text>
      <Text style={styles.label}>
        Fasilitas: {params.facilityName ?? params.facilityId ?? "-"}
      </Text>
      <TextInput
        style={styles.input}
        value={note}
        onChangeText={setNote}
        placeholder="Tambahkan catatan kondisi korban..."
        multiline
      />
      <Button title="Tambah Foto Bukti" onPress={() => void openCamera()} />
      {photoUri ? <Text style={styles.success}>Foto bukti tersimpan.</Text> : null}
      <Button title="Simpan Laporan Offline" onPress={() => void saveReport()} />
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Button title="Kembali" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, gap: 12, padding: 16 },
  title: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  label: { color: "#475569" },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#fff",
    padding: 12,
    textAlignVertical: "top",
  },
  success: { color: "#15803d", fontWeight: "700" },
  message: { color: "#334155" },
  cameraContainer: { flex: 1 },
  camera: { flex: 1 },
  cameraActions: {
    flexDirection: "row",
    justifyContent: "space-around",
    gap: 12,
    padding: 16,
  },
});
