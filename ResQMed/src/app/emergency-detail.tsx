import { useLocalSearchParams, useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useCallback, useRef, useState } from "react";
import {
  Button,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { saveEmergencyPhoto, saveEmergencyReport } from "@/services/localFiles";
import { useResQMedStore } from "@/store/useResQMedStore";
import { promptOpenSettings } from "@/utils/permissions";

export default function EmergencyDetailScreen() {
  const router = useRouter();
  const addReport = useResQMedStore((state) => state.addReport);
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
    if (Platform.OS === "web") {
      setMessage("Kamera langsung hanya tersedia di perangkat iOS/Android.");
      return;
    }

    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        const deniedMessage = result.canAskAgain
          ? "Izin kamera ditolak. Foto bukti bersifat opsional."
          : "Izin kamera ditolak permanen. Buka Pengaturan perangkat untuk mengaktifkan kamera.";
        setMessage(deniedMessage);
        if (!result.canAskAgain) {
          promptOpenSettings("Izin Kamera Diperlukan", deniedMessage);
        }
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
      if (!picture?.uri) {
        setMessage("Kamera tidak mengembalikan gambar.");
        return;
      }
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const savedUri = await saveEmergencyPhoto(
        picture.uri,
        `evidence-${timestamp}.jpg`,
      );
      setPhotoUri(savedUri);
      setCameraOpen(false);
      setMessage("Foto disimpan aman ke documentDirectory sandbox.");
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
      const entry = await saveEmergencyReport({
        facilityId: params.facilityId ?? "unknown",
        facilityName: params.facilityName ?? "Fasilitas Darurat",
        note: note.trim(),
        latitude: latitude !== null && Number.isFinite(latitude) ? latitude : null,
        longitude:
          longitude !== null && Number.isFinite(longitude) ? longitude : null,
        photoUri,
        createdAt,
      });
      addReport(entry);
      setMessage("Laporan tersimpan offline di perangkat.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan laporan.",
      );
    }
  }, [
    addReport,
    note,
    params.facilityId,
    params.facilityName,
    params.latitude,
    params.longitude,
    photoUri,
  ]);

  if (cameraOpen) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          onCameraReady={() => setCameraReady(true)}
          onMountError={(event) =>
            setMessage(event.message || "Kamera gagal dimuat")
          }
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
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Laporkan Kondisi Darurat</Text>
        <Text style={styles.label}>
          Fasilitas: {params.facilityName ?? params.facilityId ?? "-"}
        </Text>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          placeholder="Tambahkan catatan kondisi korban..."
          placeholderTextColor="#64748b"
          multiline
        />
        <Button title="Tambah Foto Bukti" onPress={() => void openCamera()} />
        {photoUri ? (
          <View style={styles.previewBox}>
            <Image source={{ uri: photoUri }} style={styles.preview} />
            <Text style={styles.success}>Foto bukti tersimpan.</Text>
          </View>
        ) : null}
        <Button
          title="Simpan Laporan Offline"
          onPress={() => void saveReport()}
        />
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Button title="Kembali" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, gap: 12, padding: 16 },
  title: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  label: { color: "#475569" },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    color: "#0f172a",
    padding: 12,
    textAlignVertical: "top",
  },
  previewBox: { gap: 6 },
  preview: { width: 120, height: 120, borderRadius: 10 },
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
