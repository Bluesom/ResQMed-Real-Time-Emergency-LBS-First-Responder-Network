import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  clearMedicalProfile,
  loadMedicalProfile,
  saveMedicalProfile,
  type MedicalProfile,
} from "@/services/secure-storage";
import {
  listEmergencyReports,
  type EmergencyReport,
} from "@/services/local-files";

export default function PrivacyStorageScreen() {
  const [profile, setProfile] = useState<MedicalProfile>({
    fullName: "",
    nik: "",
    bloodType: "",
    emergencyContact: "",
  });
  const [reports] = useState<EmergencyReport[]>(() =>
    listEmergencyReports(),
  );
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void loadMedicalProfile().then((storedProfile) => {
      if (storedProfile) {
        setProfile(storedProfile);
      }
    });
  }, []);

  const handleSave = useCallback(async () => {
    try {
      await saveMedicalProfile(profile);
      setMessage("Profil medis berhasil disimpan dengan SecureStore.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan profil.");
    }
  }, [profile]);

  const handleClear = useCallback(() => {
    Alert.alert("Hapus data sensitif?", "NIK dan data medis akan dihapus.", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => {
          void clearMedicalProfile()
            .then(() => {
              setProfile({
                fullName: "",
                nik: "",
                bloodType: "",
                emergencyContact: "",
              });
              setMessage("Data sensitif dihapus.");
            })
            .catch((error: unknown) =>
              setMessage(
                error instanceof Error ? error.message : "Gagal menghapus data.",
              ),
            );
        },
      },
    ]);
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Profil Medis Terenkripsi</Text>
      <Text style={styles.description}>
        Nama, NIK, golongan darah, dan kontak darurat disimpan dengan
        hardware-backed SecureStore.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Nama lengkap"
        value={profile.fullName}
        onChangeText={(fullName) => setProfile((current) => ({ ...current, fullName }))}
      />
      <TextInput
        style={styles.input}
        placeholder="NIK"
        keyboardType="number-pad"
        value={profile.nik}
        onChangeText={(nik) => setProfile((current) => ({ ...current, nik }))}
      />
      <TextInput
        style={styles.input}
        placeholder="Golongan darah"
        value={profile.bloodType}
        onChangeText={(bloodType) =>
          setProfile((current) => ({ ...current, bloodType }))
        }
      />
      <TextInput
        style={styles.input}
        placeholder="Kontak darurat"
        keyboardType="phone-pad"
        value={profile.emergencyContact}
        onChangeText={(emergencyContact) =>
          setProfile((current) => ({ ...current, emergencyContact }))
        }
      />

      <View style={styles.actions}>
        <Button title="Simpan Aman" onPress={() => void handleSave()} />
        <Button title="Hapus Data" color="#b91c1c" onPress={handleClear} />
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}

      <Text style={styles.title}>Laporan Offline</Text>
      <Text style={styles.description}>
        Laporan disimpan lokal di documentDirectory dan tetap tersedia saat aplikasi offline.
      </Text>
      {reports.length === 0 ? (
        <Text style={styles.empty}>Belum ada laporan darurat.</Text>
      ) : (
        reports.map((report) => (
          <View key={report.createdAt} style={styles.reportCard}>
            <Text style={styles.reportTitle}>{report.facilityName}</Text>
            <Text style={styles.reportText}>{report.note || "Tanpa catatan"}</Text>
            <Text style={styles.reportMeta}>
              {new Date(report.createdAt).toLocaleString("id-ID")}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 40 },
  title: { fontSize: 20, fontWeight: "800", color: "#0f172a" },
  description: { color: "#475569", marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actions: { gap: 8, marginVertical: 8 },
  message: { color: "#0f766e", fontWeight: "700" },
  empty: { color: "#64748b" },
  reportCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
  },
  reportTitle: { fontWeight: "800", color: "#0f172a" },
  reportText: { color: "#334155", marginTop: 4 },
  reportMeta: { color: "#64748b", marginTop: 6, fontSize: 12 },
});
