import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { ActionButton } from "../components/ActionButton";
import { EmergencyMap } from "../components/EmergencyMap";
import { FacilitySkeleton } from "../components/FacilitySkeleton";
import { useFacilityFeed } from "../hooks/useFacilityFeed";
import { useFacilitySearch } from "../hooks/useFacilitySearch";
import { useLocationTracking } from "../hooks/useLocationTracking";
import { listEmergencyMedia, saveEmergencyMedia } from "../services/emergencyMedia";
import { initializeBackgroundSync } from "../services/backgroundTasks";
import { readSensitiveValue, saveSensitiveValue } from "../services/secureStorage";
import type { EmergencyFacility, EmergencyFacilityWithDistance } from "../types/emergency";
import { findNearestLocation, formatDistance, haversineDistanceMeters } from "../utils/haversine";

const HOSPITALS: readonly EmergencyFacility[] = [
  {
    id: "rs-1",
    name: "RSUD Saiful Anwar",
    type: "hospital",
    address: "Jl. Jaksa Agung Suprapto, Malang",
    phone: "0341-362561",
    latitude: -7.9425,
    longitude: 112.6342,
  },
  {
    id: "rs-2",
    name: "RS Universitas Brawijaya",
    type: "hospital",
    address: "Jl. Pogung, Malang",
    phone: "0341-567811",
    latitude: -7.9297,
    longitude: 112.6324,
  },
];

const AMBULANCES: readonly EmergencyFacility[] = [
  {
    id: "amb-1",
    name: "Ambulans PMI Malang 01",
    type: "ambulance",
    address: "Posko PMI Malang",
    phone: "0341-362561",
    latitude: -7.9547,
    longitude: 112.6273,
  },
  {
    id: "amb-2",
    name: "Ambulans 118 Malang",
    type: "ambulance",
    address: "Pusat Panggilan Darurat",
    phone: "118",
    latitude: -7.9752,
    longitude: 112.6383,
  },
];

const LOCAL_FACILITIES: readonly EmergencyFacility[] = [...HOSPITALS, ...AMBULANCES];

export default function HomeScreen() {
  const { width, height, fontScale } = useWindowDimensions();
  const isLandscape = width > height;
  const compactWidth = width < 380;
  const panelWidth = Math.min(width * 0.42, 390);
  const panelHeight = Math.min(height * 0.48, 430);
  const router = useRouter();
  const [selectedFacility, setSelectedFacility] = useState<EmergencyFacilityWithDistance | null>(null);
  const [medicalNote, setMedicalNote] = useState("");
  const [storedNote, setStoredNote] = useState<string | null>(null);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);
  const [backgroundSyncStatus, setBackgroundSyncStatus] = useState("Menyiapkan sinkronisasi latar belakang…");
  const { facilities: remoteFacilities, status: feedStatus } = useFacilityFeed(LOCAL_FACILITIES);
  const { query, setQuery, filteredFacilities } = useFacilitySearch(remoteFacilities);

  useEffect(() => {
    void initializeBackgroundSync()
      .then((state) => {
        if (!state.available) {
          setBackgroundSyncStatus("Sinkronisasi latar belakang tidak tersedia di platform ini.");
        } else if (!state.registered) {
          setBackgroundSyncStatus("Sinkronisasi latar belakang dibatasi sistem.");
        } else {
          setBackgroundSyncStatus("Sinkronisasi latar belakang aktif.");
        }
      })
      .catch((error: unknown) => {
        setBackgroundSyncStatus(
          error instanceof Error
            ? `Sinkronisasi latar belakang gagal: ${error.message}`
            : "Sinkronisasi latar belakang gagal.",
        );
      });
  }, []);

  useEffect(() => {
    void Promise.resolve()
      .then(() => listEmergencyMedia())
      .then((media) => setMediaUri(media.at(-1) ?? null))
      .catch((error: unknown) => setMilestoneError(
        error instanceof Error ? error.message : "Lampiran medis gagal dimuat.",
      ));
  }, []);

  const handleSaveMedicalNote = useCallback(async () => {
    try {
      setMilestoneError(null);
      await saveSensitiveValue("resqmed.medical-note", medicalNote);
      setStoredNote(medicalNote);
    } catch (error) {
      setMilestoneError(error instanceof Error ? error.message : "Catatan medis gagal disimpan.");
    }
  }, [medicalNote]);

  const handleReadMedicalNote = useCallback(async () => {
    try {
      setMilestoneError(null);
      setStoredNote(await readSensitiveValue("resqmed.medical-note"));
    } catch (error) {
      setMilestoneError(error instanceof Error ? error.message : "Catatan medis gagal dibaca.");
    }
  }, []);

  const handleCaptureMedicalPhoto = useCallback(async () => {
    try {
      setMilestoneError(null);
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setMilestoneError("Izin kamera ditolak. Berikan izin kamera untuk melampirkan foto medis.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
      if (result.canceled || !result.assets[0]) return;
      setMediaUri(await saveEmergencyMedia(result.assets[0].uri));
    } catch (error) {
      setMilestoneError(error instanceof Error ? error.message : "Foto medis gagal disimpan.");
    }
  }, []);

  const {
    status,
    errorMessage,
    currentLocation,
    isTracking,
    requestPermissionAndStart,
    stopTracking,
  } = useLocationTracking({ profile: "balanced" });

  const facilitiesWithDistance = useMemo<EmergencyFacilityWithDistance[]>(() => {
    if (!currentLocation) return [];
    return filteredFacilities
      .map((facility) => ({
        ...facility,
        distanceMeters: haversineDistanceMeters(currentLocation, facility),
      }))
      .sort((first, second) => first.distanceMeters - second.distanceMeters);
  }, [currentLocation, filteredFacilities]);

  const nearestFacility = useMemo(() => {
    if (!currentLocation) return null;
    return findNearestLocation(currentLocation, filteredFacilities);
  }, [currentLocation, filteredFacilities]);

  const handleFacilityPress = useCallback((facility: EmergencyFacilityWithDistance) => {
    setSelectedFacility(facility);
  }, []);

  const handleStartTracking = useCallback(() => {
    void requestPermissionAndStart();
  }, [requestPermissionAndStart]);

  const handleStopTracking = useCallback(() => {
    stopTracking();
  }, [stopTracking]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "right", "bottom", "left"]}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View style={[styles.layout, { flexDirection: isLandscape ? "row" : "column" }]}>
          <ScrollView
            style={[styles.controlPanel, isLandscape ? { width: panelWidth } : { height: panelHeight }]}
            contentContainerStyle={[styles.controlContent, { padding: compactWidth ? 12 : 16 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <View style={styles.headerRow}>
                <View style={styles.headerText}>
                  <Text style={[styles.title, { fontSize: fontScale > 1.2 ? 22 : 24 }]}>ResQMed</Text>
                  <Text style={styles.subtitle}>Smart Health & Emergency Response System</Text>
                </View>
                <ActionButton
                  label="Privasi"
                  onPress={() => router.push("/privacy-storage")}
                  containerStyle={styles.privacyButton}
                />
              </View>
            </View>

            <View style={styles.feedStatus}>
              <View style={[
                styles.statusDot,
                feedStatus === "live" ? styles.liveDot :
                  feedStatus === "offline" ? styles.offlineDot : styles.connectingDot,
              ]} />
              <Text style={styles.statusText} accessibilityLiveRegion="polite">
                Data fasilitas: {feedStatus === "live" ? "Realtime" :
                  feedStatus === "connecting" ? "Menghubungkan…" : "Offline — data lokal"}
              </Text>
            </View>
            <Text style={styles.helperText}>{backgroundSyncStatus}</Text>
            {feedStatus === "connecting" ? <FacilitySkeleton /> : null}

            <TextInput
              accessibilityLabel="Cari fasilitas darurat"
              value={query}
              onChangeText={setQuery}
              placeholder="Cari rumah sakit atau ambulans"
              style={styles.input}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {filteredFacilities.length === 0 ? (
              <Text style={styles.statusText}>Fasilitas tidak ditemukan.</Text>
            ) : null}

            <Text style={styles.sectionTitle}>Data medis darurat</Text>
            <Text style={styles.helperText}>Catatan disimpan aman hanya di perangkat ini.</Text>
            <TextInput
              accessibilityLabel="Catatan medis darurat"
              value={medicalNote}
              onChangeText={setMedicalNote}
              placeholder="Alergi atau kondisi penting (opsional)"
              style={[styles.input, styles.noteInput]}
              multiline
              textAlignVertical="top"
              returnKeyType="done"
            />
            <View style={styles.actionRow}>
              <ActionButton label="Simpan aman" onPress={() => void handleSaveMedicalNote()} variant="primary" containerStyle={styles.actionItem} />
              <ActionButton label="Baca tersimpan" onPress={() => void handleReadMedicalNote()} containerStyle={styles.actionItem} />
              <ActionButton label="Foto medis" onPress={() => void handleCaptureMedicalPhoto()} containerStyle={styles.actionItem} />
            </View>
            {storedNote !== null ? (
              <Text style={styles.statusText}>Catatan tersimpan: {storedNote || "(kosong)"}</Text>
            ) : null}
            {mediaUri ? (
              <Image source={{ uri: mediaUri }} style={styles.mediaPreview} accessibilityLabel="Foto medis tersimpan lokal" />
            ) : null}
            {milestoneError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>{milestoneError}</Text>
            ) : null}

            {status === "idle" ? (
              <ActionButton label="Aktifkan lokasi darurat" onPress={handleStartTracking} variant="primary" />
            ) : null}
            {status === "requesting_permission" ? (
              <View style={styles.trackingRow}>
                <ActivityIndicator size="small" color="#0f766e" />
                <Text style={styles.statusText}>Meminta izin lokasi…</Text>
              </View>
            ) : null}
            {status === "denied" || status === "error" ? (
              <Text style={styles.errorText}>{errorMessage}</Text>
            ) : null}
            {isTracking ? (
              <View style={styles.trackingRow}>
                <Text style={styles.statusText}>Pelacakan lokasi aktif</Text>
                <ActionButton label="Hentikan" onPress={handleStopTracking} />
              </View>
            ) : null}
            {nearestFacility ? (
              <Text style={styles.nearestText}>
                Terdekat: {nearestFacility.name} — {Math.round(nearestFacility.distanceMeters)} m
              </Text>
            ) : null}

            {selectedFacility ? (
              <View style={styles.detailCard}>
                <Text style={styles.detailTitle}>{selectedFacility.name}</Text>
                <Text style={styles.detailText}>
                  {formatDistance(selectedFacility.distanceMeters)} · {selectedFacility.type === "ambulance" ? "Ambulans" : "Rumah Sakit"}
                </Text>
                <ActionButton
                  label="Buka detail darurat"
                  onPress={() => router.push({
                    pathname: "/emergency-detail",
                    params: {
                      facilityId: selectedFacility.id,
                      facilityName: selectedFacility.name,
                      latitude: String(selectedFacility.latitude),
                      longitude: String(selectedFacility.longitude),
                    },
                  })}
                  variant="primary"
                />
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.mapContainer, !isLandscape && styles.portraitMap]}>
            <EmergencyMap
              userLocation={currentLocation}
              facilities={facilitiesWithDistance}
              onFacilityPress={handleFacilityPress}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#f8fafc" },
  keyboardAvoiding: { flex: 1 },
  layout: { flex: 1, gap: 8, paddingHorizontal: 8, paddingBottom: 8 },
  controlPanel: { flexShrink: 1, backgroundColor: "#ffffff", borderRadius: 16 },
  controlContent: { gap: 10 },
  header: { gap: 3 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerText: { flex: 1 },
  privacyButton: { minWidth: 72 },
  title: { fontWeight: "800", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#64748b" },
  feedStatus: { minHeight: 24, flexDirection: "row", alignItems: "center", gap: 8 },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  liveDot: { backgroundColor: "#16a34a" },
  offlineDot: { backgroundColor: "#f59e0b" },
  connectingDot: { backgroundColor: "#2563eb" },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#0f172a", marginTop: 4 },
  helperText: { fontSize: 12, color: "#64748b", marginTop: -7 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#ffffff",
    color: "#0f172a",
    fontSize: 15,
  },
  noteInput: { minHeight: 64, maxHeight: 110 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionItem: { flexGrow: 1, flexBasis: 95 },
  trackingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  statusText: { fontSize: 14, color: "#334155", flexShrink: 1 },
  errorText: { fontSize: 13, color: "#b91c1c" },
  nearestText: { fontSize: 14, fontWeight: "700", color: "#0f766e" },
  mediaPreview: { width: 96, height: 96, borderRadius: 12 },
  mapContainer: { flex: 1, minWidth: 0, overflow: "hidden", borderRadius: 16, backgroundColor: "#e2e8f0" },
  portraitMap: { minHeight: 210 },
  detailCard: { padding: 14, backgroundColor: "#f8fafc", borderRadius: 12, gap: 8 },
  detailTitle: { fontSize: 17, fontWeight: "800", color: "#0f172a" },
  detailText: { fontSize: 14, color: "#475569" },
});
