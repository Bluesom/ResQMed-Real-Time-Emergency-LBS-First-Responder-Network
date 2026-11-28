import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Button,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  Image,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { EmergencyMap } from "../components/EmergencyMap";
import { useLocationTracking } from "../hooks/useLocationTracking";
import {
  findNearestLocation,
  formatDistance,
  haversineDistanceMeters,
} from "../utils/haversine";
import type {
  EmergencyFacility,
  EmergencyFacilityWithDistance,
} from "../types/emergency";
import { listEmergencyMedia, saveEmergencyMedia } from "../services/emergencyMedia";
import { readSensitiveValue, saveSensitiveValue } from "../services/secureStorage";
import { useFacilityFeed } from "../hooks/useFacilityFeed";
import { useFacilitySearch } from "../hooks/useFacilitySearch";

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
  const router = useRouter();
  const [selectedFacility, setSelectedFacility] =
    useState<EmergencyFacilityWithDistance | null>(null);
  const [medicalNote, setMedicalNote] = useState("");
  const [storedNote, setStoredNote] = useState<string | null>(null);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);
  const { facilities: remoteFacilities, status: feedStatus } = useFacilityFeed(LOCAL_FACILITIES);
  const { query, setQuery, filteredFacilities } = useFacilitySearch(remoteFacilities);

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
  } = useLocationTracking({
    profile: "balanced",
  });

  /**
   * useMemo mencegah perhitungan Haversine dijalankan ulang
   * pada setiap render kecuali lokasi atau data fasilitas berubah.
   */
  const facilitiesWithDistance = useMemo<EmergencyFacilityWithDistance[]>(
    () => {
      if (!currentLocation) {
        return [];
      }

      return filteredFacilities
        .map((facility) => ({
          ...facility,
          distanceMeters: haversineDistanceMeters(currentLocation, facility),
        }))
        .sort(
          (firstFacility, secondFacility) =>
            firstFacility.distanceMeters - secondFacility.distanceMeters,
        );
    },
    [currentLocation, filteredFacilities],
  );

  const nearestFacility = useMemo(() => {
    if (!currentLocation) {
      return null;
    }

    return findNearestLocation(currentLocation, filteredFacilities);
  }, [currentLocation, filteredFacilities]);

  const handleFacilityPress = useCallback(
    (facility: EmergencyFacilityWithDistance) => {
      setSelectedFacility(facility);
    },
    [],
  );

  const handleStartTracking = useCallback(() => {
    void requestPermissionAndStart();
  }, [requestPermissionAndStart]);

  const handleStopTracking = useCallback(() => {
    stopTracking();
  }, [stopTracking]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>ResQMed</Text>
        <Text style={styles.subtitle}>
          Smart Health & Emergency Response System
        </Text>
      </View>

      <View style={styles.statusContainer}>
        <View style={styles.feedStatus}>
          <Text style={styles.statusText}>
            Data fasilitas: {feedStatus === "live" ? "Realtime" : feedStatus === "connecting" ? "Menghubungkan…" : "Offline — data lokal"}
          </Text>
        </View>
        <TextInput
          accessibilityLabel="Cari fasilitas darurat"
          value={query}
          onChangeText={setQuery}
          placeholder="Cari rumah sakit atau ambulans"
          style={styles.input}
          returnKeyType="search"
        />
        {filteredFacilities.length === 0 ? <Text style={styles.statusText}>Fasilitas tidak ditemukan.</Text> : null}
        <Text style={styles.sectionTitle}>Data medis darurat (tersimpan aman di perangkat)</Text>
        <TextInput accessibilityLabel="Catatan medis darurat" value={medicalNote} onChangeText={setMedicalNote} placeholder="Alergi atau kondisi penting (opsional)" style={styles.input} />
        <View style={styles.row}>
          <Button title="Simpan aman" onPress={() => void handleSaveMedicalNote()} />
          <Button title="Baca tersimpan" onPress={() => void handleReadMedicalNote()} />
          <Button title="Foto medis" onPress={() => void handleCaptureMedicalPhoto()} />
        </View>
        {storedNote !== null ? <Text style={styles.statusText}>Catatan tersimpan: {storedNote || "(kosong)"}</Text> : null}
        {mediaUri ? <Image source={{ uri: mediaUri }} style={styles.mediaPreview} accessibilityLabel="Foto medis tersimpan lokal" /> : null}
        {milestoneError ? <Text accessibilityRole="alert" style={styles.errorText}>{milestoneError}</Text> : null}
        {status === "idle" ? (
          <Button title="Aktifkan Lokasi Darurat" onPress={handleStartTracking} />
        ) : null}

        {status === "requesting_permission" ? (
          <View style={styles.row}>
            <ActivityIndicator size="small" />
            <Text style={styles.statusText}>Meminta izin lokasi...</Text>
          </View>
        ) : null}

        {status === "denied" || status === "error" ? (
          <Text style={styles.errorText}>{errorMessage}</Text>
        ) : null}

        {isTracking ? (
          <View style={styles.row}>
            <Text style={styles.statusText}>Pelacakan lokasi aktif</Text>
            <Button title="Hentikan" onPress={handleStopTracking} />
          </View>
        ) : null}

        {nearestFacility ? (
          <Text style={styles.nearestText}>
            Terdekat: {nearestFacility.name} —{" "}
            {Math.round(nearestFacility.distanceMeters)} m
          </Text>
        ) : null}
      </View>

      <View style={styles.mapContainer}>
        <EmergencyMap
          userLocation={currentLocation}
          facilities={facilitiesWithDistance}
          onFacilityPress={handleFacilityPress}
        />
      </View>

      {selectedFacility ? (
        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>{selectedFacility.name}</Text>
          <Text style={styles.detailText}>
            {formatDistance(selectedFacility.distanceMeters)} •{" "}
            {selectedFacility.type === "ambulance" ? "Ambulans" : "Rumah Sakit"}
          </Text>
          <Button
            title="Buka Detail Darurat"
            onPress={() =>
              router.push({
                pathname: "/emergency-detail",
                params: {
                  facilityId: selectedFacility.id,
                },
              })
            }
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  input: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 8, padding: 10, backgroundColor: "#fff" },
  feedStatus: { flexDirection: "row", alignItems: "center" },
  mediaPreview: { width: 96, height: 96, borderRadius: 8 },
  safeArea: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    color: "#64748b",
  },
  statusContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  statusText: {
    fontSize: 14,
    color: "#334155",
  },
  errorText: {
    fontSize: 13,
    color: "#b91c1c",
  },
  nearestText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f766e",
  },
  mapContainer: {
    flex: 1,
    overflow: "hidden",
  },
  detailCard: {
    padding: 16,
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    gap: 8,
  },
  detailTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  detailText: {
    fontSize: 14,
    color: "#475569",
  },
});
