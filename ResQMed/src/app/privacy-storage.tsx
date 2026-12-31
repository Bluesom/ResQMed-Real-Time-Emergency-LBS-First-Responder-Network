import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Button,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";

import { EmergencyMedicalCard } from "@/components/EmergencyMedicalCard";
import { BUNDLED_EMERGENCY_CONTACTS } from "@/constants/emergency";
import {
  deleteEmergencyReport,
  formatReportForSharing,
  listEmergencyReportsAsync,
} from "@/services/localFiles";
import { syncPendingReports } from "@/services/reportSync";
import {
  clearMedicalProfile,
  loadMedicalProfile,
  loadPersonalEmergencyContacts,
  MEDICAL_NOTE_KEY,
  readSensitiveValue,
  saveMedicalProfile,
  savePersonalEmergencyContacts,
  type MedicalProfile,
} from "@/services/secureStorage";
import { useResQMedStore } from "@/store/useResQMedStore";
import type { EmergencyContact, EmergencyReportEntry } from "@/types/emergency";
import { authenticateForMedicalAccess } from "@/utils/biometrics";
import { dialEmergencyNumber } from "@/utils/permissions";

export default function PrivacyStorageScreen() {
  const isDark = useColorScheme() === "dark";
  const reports = useResQMedStore((state) => state.reports);
  const setReports = useResQMedStore((state) => state.setReports);
  const removeReport = useResQMedStore((state) => state.removeReport);
  const updateReportSyncStatus = useResQMedStore(
    (state) => state.updateReportSyncStatus,
  );
  const personalContacts = useResQMedStore((state) => state.personalContacts);
  const setPersonalContacts = useResQMedStore(
    (state) => state.setPersonalContacts,
  );
  const addPersonalContact = useResQMedStore(
    (state) => state.addPersonalContact,
  );
  const removePersonalContact = useResQMedStore(
    (state) => state.removePersonalContact,
  );

  const [profile, setProfile] = useState<MedicalProfile>({
    fullName: "",
    nik: "",
    bloodType: "",
    emergencyContact: "",
  });
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [medicalNote, setMedicalNote] = useState<string | null>(null);
  const [profileUnlocked, setProfileUnlocked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [loadingReports, setLoadingReports] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void loadMedicalProfile()
      .then(({ profile: stored, warning }) => {
        if (!active) return;
        if (stored) setProfile(stored);
        if (warning) setMessage(warning);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMessage(
          error instanceof Error
            ? error.message
            : "Gagal memuat profil medis terenkripsi.",
        );
      });

    void loadPersonalEmergencyContacts()
      .then(({ contacts, warning }) => {
        if (!active) return;
        setPersonalContacts(contacts);
        if (warning) setMessage(warning);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMessage(
          error instanceof Error
            ? error.message
            : "Gagal memuat kontak darurat pribadi.",
        );
      });

    void readSensitiveValue(MEDICAL_NOTE_KEY)
      .then((note) => {
        if (active) setMedicalNote(note);
      })
      .catch(() => {
        if (active) setMedicalNote(null);
      });

    return () => {
      active = false;
    };
  }, [setPersonalContacts]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoadingReports(true);

      void listEmergencyReportsAsync()
        .then(({ entries, corruptedCount }) => {
          if (!active) return;
          setReports(entries);
          if (corruptedCount > 0) {
            setMessage(
              `${corruptedCount} berkas laporan rusak tidak dapat dibaca.`,
            );
          }
        })
        .catch((error: unknown) => {
          if (!active) return;
          setMessage(
            error instanceof Error
              ? error.message
              : "Gagal membaca laporan offline.",
          );
        })
        .finally(() => {
          if (active) setLoadingReports(false);
        });

      return () => {
        active = false;
      };
    }, [setReports]),
  );

  const allContacts = useMemo<readonly EmergencyContact[]>(
    () => [...personalContacts, ...BUNDLED_EMERGENCY_CONTACTS],
    [personalContacts],
  );

  const handleSaveProfile = useCallback(async () => {
    try {
      const normalized = await saveMedicalProfile(profile);
      setProfile(normalized);
      setMessage("Profil medis berhasil disimpan aman di SecureStore.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan profil.",
      );
    }
  }, [profile]);

  const handleClearProfile = useCallback(() => {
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
              setMessage("Data sensitif berhasil dihapus.");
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

  const handleAddContact = useCallback(async () => {
    const name = contactName.trim();
    const phone = contactPhone.replace(/[^\d+\-\s]/g, "").trim();
    if (!name || phone.replace(/\D/g, "").length < 3) {
      setMessage("Masukkan nama dan nomor kontak darurat yang valid.");
      return;
    }

    const nextContact: EmergencyContact = {
      id: `personal-${Date.now()}`,
      name,
      phone,
      category: "personal",
      description: "Kontak darurat pribadi (offline-first)",
    };

    try {
      const nextList = [...personalContacts, nextContact];
      await savePersonalEmergencyContacts(nextList);
      addPersonalContact(nextContact);
      setContactName("");
      setContactPhone("");
      setMessage("Kontak darurat pribadi disimpan aman (offline).");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal menyimpan kontak.",
      );
    }
  }, [addPersonalContact, contactName, contactPhone, personalContacts]);

  const handleRemoveContact = useCallback(
    async (id: string) => {
      try {
        const nextList = personalContacts.filter((item) => item.id !== id);
        await savePersonalEmergencyContacts(nextList);
        removePersonalContact(id);
        setMessage("Kontak pribadi dihapus.");
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Gagal menghapus kontak.",
        );
      }
    },
    [personalContacts, removePersonalContact],
  );

  const handleDial = useCallback(async (phone: string) => {
    const result = await dialEmergencyNumber(phone);
    if (!result.ok && result.error) {
      setMessage(result.error);
    }
  }, []);

  const handleUnlockProfile = useCallback(async () => {
    const auth = await authenticateForMedicalAccess();
    setProfileUnlocked(auth.unlocked);
    if (auth.message) {
      setMessage(auth.message);
    }
  }, []);

  const handleShareReport = useCallback(async (entry: EmergencyReportEntry) => {
    try {
      await Share.share({
        title: "Laporan Darurat ResQMed",
        message: formatReportForSharing(entry),
      });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Gagal membagikan laporan.",
      );
    }
  }, []);

  const handleSyncReports = useCallback(async () => {
    setSyncing(true);
    try {
      const result = await syncPendingReports(reports);
      for (const fileName of result.syncedFileNames) {
        updateReportSyncStatus(fileName, "synced");
      }
      setMessage(result.message);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Gagal menyinkronkan laporan.",
      );
    } finally {
      setSyncing(false);
    }
  }, [reports, updateReportSyncStatus]);

  const handleDeleteReport = useCallback(
    async (fileName: string) => {
      try {
        await deleteEmergencyReport(fileName);
        removeReport(fileName);
        setMessage("Laporan offline dihapus dari perangkat.");
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Gagal menghapus laporan.",
        );
      }
    },
    [removeReport],
  );

  return (
    <KeyboardAvoidingView
      style={[styles.flex, isDark && styles.containerDark]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <EmergencyMedicalCard profile={profile} medicalNote={medicalNote} />

        <Text style={styles.title}>Profil Medis Terenkripsi</Text>
        <Text style={styles.description}>
          Nama, NIK (16 digit), golongan darah, dan kontak darurat disimpan
          dengan hardware-backed SecureStore.
        </Text>

        {!profileUnlocked ? (
          <View style={styles.reportCard}>
            <Text style={styles.reportText}>
              Data NIK dan form edit dilindungi autentikasi biometrik opsional.
            </Text>
            <View style={styles.inlineActions}>
              <Button
                title="Buka Editor Profil (Biometrik)"
                onPress={() => void handleUnlockProfile()}
              />
            </View>
          </View>
        ) : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Nama lengkap"
              placeholderTextColor="#64748b"
              value={profile.fullName}
              onChangeText={(fullName) =>
                setProfile((current) => ({ ...current, fullName }))
              }
            />
            <TextInput
              style={styles.input}
              placeholder="NIK (16 digit angka)"
              placeholderTextColor="#64748b"
              keyboardType="number-pad"
              maxLength={16}
              value={profile.nik}
              onChangeText={(nik) => setProfile((current) => ({ ...current, nik }))}
            />
            <TextInput
              style={styles.input}
              placeholder="Golongan darah (A, B, AB, O)"
              placeholderTextColor="#64748b"
              value={profile.bloodType}
              onChangeText={(bloodType) =>
                setProfile((current) => ({ ...current, bloodType }))
              }
            />
            <TextInput
              style={styles.input}
              placeholder="Kontak darurat utama"
              placeholderTextColor="#64748b"
              keyboardType="phone-pad"
              value={profile.emergencyContact}
              onChangeText={(emergencyContact) =>
                setProfile((current) => ({ ...current, emergencyContact }))
              }
            />

            <View style={styles.actions}>
              <Button
                title="Simpan Aman"
                onPress={() => void handleSaveProfile()}
              />
              <Button
                title="Hapus Data"
                color="#b91c1c"
                onPress={handleClearProfile}
              />
            </View>
          </>
        )}

        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Text style={styles.title}>Kontak Darurat Offline-First</Text>
        <Text style={styles.description}>
          Daftar nomor penting selalu dapat diakses dan dihubungi tanpa internet.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Nama kontak pribadi (mis. Ibu / Kakak)"
          placeholderTextColor="#64748b"
          value={contactName}
          onChangeText={setContactName}
        />
        <TextInput
          style={styles.input}
          placeholder="Nomor telepon darurat"
          placeholderTextColor="#64748b"
          keyboardType="phone-pad"
          value={contactPhone}
          onChangeText={setContactPhone}
        />
        <Button
          title="Tambah Kontak Pribadi"
          onPress={() => void handleAddContact()}
        />

        {allContacts.map((contact) => (
          <View key={contact.id} style={styles.reportCard}>
            <Text style={styles.reportTitle}>
              {contact.name} · {contact.phone}
            </Text>
            {contact.description ? (
              <Text style={styles.reportMeta}>{contact.description}</Text>
            ) : null}
            <View style={styles.inlineActions}>
              <Button
                title="Telepon"
                onPress={() => void handleDial(contact.phone)}
              />
              {contact.category === "personal" ? (
                <Button
                  title="Hapus"
                  color="#b91c1c"
                  onPress={() => void handleRemoveContact(contact.id)}
                />
              ) : null}
            </View>
          </View>
        ))}

        <Text style={[styles.title, isDark && styles.textDark]}>Laporan Offline</Text>
        <Text style={[styles.description, isDark && styles.subDark]}>
          Laporan disimpan lokal di documentDirectory sandbox perangkat.
        </Text>
        {reports.length > 0 ? (
          <Button
            title={
              syncing
                ? "Menyinkronkan…"
                : "Sinkronkan Laporan Pending ke Supabase"
            }
            disabled={syncing}
            onPress={() => void handleSyncReports()}
          />
        ) : null}
        {loadingReports ? (
          <ActivityIndicator size="small" color="#0f766e" />
        ) : reports.length === 0 ? (
          <Text style={styles.empty}>Belum ada laporan darurat.</Text>
        ) : (
          reports.map((entry) => (
            <View key={entry.fileName} style={styles.reportCard}>
              <Text style={styles.reportTitle}>
                {entry.report.facilityName}
              </Text>
              <Text style={styles.reportText}>
                {entry.report.note || "Tanpa catatan"}
              </Text>
              <Text style={styles.reportMeta}>
                {new Date(entry.report.createdAt).toLocaleString("id-ID")} ·{" "}
                {entry.report.syncStatus === "synced"
                  ? "Terkirim"
                  : "Menunggu Sinyal"}
              </Text>
              <View style={styles.inlineActions}>
                <Button
                  title="Bagikan"
                  onPress={() => void handleShareReport(entry)}
                />
                <Button
                  title="Hapus Laporan"
                  color="#b91c1c"
                  onPress={() => void handleDeleteReport(entry.fileName)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, gap: 10, paddingBottom: 40 },
  containerDark: { backgroundColor: "#020617" },
  textDark: { color: "#f8fafc" },
  subDark: { color: "#cbd5e1" },
  title: { fontSize: 20, fontWeight: "800", color: "#0f172a", marginTop: 8 },
  description: { color: "#475569", marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    color: "#0f172a",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actions: { gap: 8, marginVertical: 8 },
  inlineActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    flexWrap: "wrap",
  },
  message: { color: "#0f766e", fontWeight: "700" },
  empty: { color: "#64748b" },
  reportCard: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
  },
  reportTitle: { fontWeight: "800", color: "#0f172a" },
  reportText: { color: "#334155", marginTop: 4 },
  reportMeta: { color: "#64748b", marginTop: 4, fontSize: 12 },
});
