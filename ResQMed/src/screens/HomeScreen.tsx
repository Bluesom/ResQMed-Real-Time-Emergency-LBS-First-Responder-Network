import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import { ActionButton } from "../components/ActionButton";
import { EmergencyMap } from "../components/EmergencyMap";
import { FacilitySkeleton } from "../components/FacilitySkeleton";
import { PanicButton } from "../components/PanicButton";
import { PermissionOnboardingModal } from "../components/PermissionOnboardingModal";
import { LOCAL_FACILITIES } from "../constants/emergency";
import { useFacilityFeed } from "../hooks/useFacilityFeed";
import { useFacilitySearch } from "../hooks/useFacilitySearch";
import { useLocationTracking } from "../hooks/useLocationTracking";
import { initializeBackgroundSync } from "../services/backgroundTasks";
import { listEmergencyMediaAsync, saveEmergencyPhoto } from "../services/localFiles";
import { sendGeofenceNotification } from "../services/notifications";
import {
  isOnboardingCompleted,
  markOnboardingCompleted,
  MEDICAL_NOTE_KEY,
  readSensitiveValue,
  saveSensitiveValue,
} from "../services/secureStorage";
import { useResQMedStore } from "../store/useResQMedStore";
import type {
  EmergencyFacilityWithDistance,
  FacilityTypeFilter,
} from "../types/emergency";
import {
  evaluateGeofences,
  findNewlyEnteredGeofences,
} from "../utils/geofence";
import { triggerGeofenceHaptic } from "../utils/haptics";
import {
  findNearestLocation,
  formatDistance,
  haversineDistanceMeters,
} from "../utils/haversine";
import {
  openExternalNavigation,
  promptOpenSettings,
} from "../utils/permissions";

const GEOFENCE_PRESETS = [1_000, 1_500, 3_000] as const;
const FACILITY_FILTERS: readonly { key: FacilityTypeFilter; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "hospital", label: "Rumah Sakit" },
  { key: "ambulance", label: "Ambulans" },
];

export default function HomeScreen() {
  const isDark = useColorScheme() === "dark";
  const { width, height, fontScale } = useWindowDimensions();
  const isLandscape = width > height;
  const compactWidth = width < 380;
  const panelWidth = Math.min(width * 0.44, 410);
  const panelHeight = Math.min(height * 0.52, 460);
  const router = useRouter();
  const [panelExpanded, setPanelExpanded] = useState(true);
  const [onboardingVisible, setOnboardingVisible] = useState(false);

  useEffect(() => {
    let active = true;
    void isOnboardingCompleted().then((completed) => {
      if (active && !completed) {
        setOnboardingVisible(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Precision selectors dari Zustand UDF store.
  const selectedFacilityId = useResQMedStore(
    (state) => state.selectedFacilityId,
  );
  const selectFacility = useResQMedStore((state) => state.selectFacility);
  const geofenceRadiusMeters = useResQMedStore(
    (state) => state.geofenceRadiusMeters,
  );
  const setGeofenceRadiusMeters = useResQMedStore(
    (state) => state.setGeofenceRadiusMeters,
  );
  const activeGeofenceIds = useResQMedStore(
    (state) => state.activeGeofenceIds,
  );
  const setActiveGeofenceIds = useResQMedStore(
    (state) => state.setActiveGeofenceIds,
  );
  const backgroundSyncStatus = useResQMedStore(
    (state) => state.backgroundSyncStatus,
  );
  const setBackgroundSyncStatus = useResQMedStore(
    (state) => state.setBackgroundSyncStatus,
  );

  const [medicalNote, setMedicalNote] = useState("");
  const [storedNote, setStoredNote] = useState<string | null>(null);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);
  const [geofenceAlertText, setGeofenceAlertText] = useState<string | null>(
    null,
  );
  const prevGeofenceIdsRef = useRef<readonly string[]>([]);

  const {
    facilities: remoteFacilities,
    status: feedStatus,
    source: feedSource,
  } = useFacilityFeed(LOCAL_FACILITIES);
  const { query, setQuery, typeFilter, setTypeFilter, filteredFacilities } =
    useFacilitySearch(remoteFacilities);

  const {
    status,
    errorMessage,
    canAskAgain,
    currentLocation,
    isTracking,
    backgroundTrackingEnabled,
    requestPermissionAndStart,
    stopTracking,
    enableBackgroundTracking,
    disableBackgroundTracking,
    openLocationSettings,
  } = useLocationTracking({ profile: "balanced" });

  useEffect(() => {
    let active = true;
    void initializeBackgroundSync()
      .then((state) => {
        if (!active) return;
        if (!state.available) {
          setBackgroundSyncStatus(
            "Sinkronisasi latar belakang tidak tersedia di platform ini.",
          );
        } else if (!state.registered) {
          setBackgroundSyncStatus(
            "Sinkronisasi latar belakang dibatasi sistem.",
          );
        } else {
          setBackgroundSyncStatus("Sinkronisasi latar belakang aktif.");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setBackgroundSyncStatus(
          error instanceof Error
            ? `Sinkronisasi latar belakang gagal: ${error.message}`
            : "Sinkronisasi latar belakang gagal.",
        );
      });

    return () => {
      active = false;
    };
  }, [setBackgroundSyncStatus]);

  useEffect(() => {
    let active = true;
    void listEmergencyMediaAsync()
      .then((media) => {
        if (active) setMediaUri(media.at(-1) ?? null);
      })
      .catch((error: unknown) => {
        if (active) {
          setMilestoneError(
            error instanceof Error
              ? error.message
              : "Lampiran medis gagal dimuat.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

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

  const geofenceMatches = useMemo(
    () =>
      evaluateGeofences(
        currentLocation,
        remoteFacilities,
        geofenceRadiusMeters,
      ),
    [currentLocation, remoteFacilities, geofenceRadiusMeters],
  );

  useEffect(() => {
    const nextIds = geofenceMatches.map((match) => match.facility.id);
    const newlyEntered = findNewlyEnteredGeofences(
      prevGeofenceIdsRef.current,
      geofenceMatches,
    );
    const prevIds = prevGeofenceIdsRef.current;
    const changed =
      prevIds.length !== nextIds.length ||
      nextIds.some((id, index) => id !== prevIds[index]);

    if (changed) {
      prevGeofenceIdsRef.current = nextIds;
      setActiveGeofenceIds(nextIds);
    }

    if (newlyEntered.length > 0) {
      const first = newlyEntered[0];
      const distText = formatDistance(first.distanceMeters);
      triggerGeofenceHaptic();
      setGeofenceAlertText(
        `Masuk area geofence: ${first.facility.name} (${distText})`,
      );
      void sendGeofenceNotification(first.facility.name, distText);
    } else if (nextIds.length === 0) {
      setGeofenceAlertText(null);
    }
  }, [geofenceMatches, setActiveGeofenceIds]);

  const selectedFacility = useMemo<EmergencyFacilityWithDistance | null>(() => {
    if (!selectedFacilityId) return null;
    return (
      facilitiesWithDistance.find((item) => item.id === selectedFacilityId) ??
      null
    );
  }, [facilitiesWithDistance, selectedFacilityId]);

  const handleSaveMedicalNote = useCallback(async () => {
    try {
      setMilestoneError(null);
      await saveSensitiveValue(MEDICAL_NOTE_KEY, medicalNote);
      setStoredNote(medicalNote);
    } catch (error) {
      setMilestoneError(
        error instanceof Error
          ? error.message
          : "Catatan medis gagal disimpan.",
      );
    }
  }, [medicalNote]);

  const handleReadMedicalNote = useCallback(async () => {
    try {
      setMilestoneError(null);
      setStoredNote(await readSensitiveValue(MEDICAL_NOTE_KEY));
    } catch (error) {
      setMilestoneError(
        error instanceof Error ? error.message : "Catatan medis gagal dibaca.",
      );
    }
  }, []);

  const handleCaptureMedicalPhoto = useCallback(async () => {
    try {
      setMilestoneError(null);
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        const message = permission.canAskAgain
          ? "Izin kamera ditolak. Berikan izin kamera untuk melampirkan foto medis."
          : "Izin kamera ditolak permanen. Buka Pengaturan perangkat untuk mengaktifkan kamera.";
        setMilestoneError(message);
        if (!permission.canAskAgain) {
          promptOpenSettings("Izin Kamera Diperlukan", message);
        }
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.7,
      });
      if (result.canceled || !result.assets[0]) return;
      setMediaUri(await saveEmergencyPhoto(result.assets[0].uri));
    } catch (error) {
      setMilestoneError(
        error instanceof Error ? error.message : "Foto medis gagal disimpan.",
      );
    }
  }, []);

  const handleFacilityPress = useCallback(
    (facility: EmergencyFacilityWithDistance) => {
      selectFacility(facility.id);
    },
    [selectFacility],
  );

  const handleStartTracking = useCallback(() => {
    void requestPermissionAndStart();
  }, [requestPermissionAndStart]);

  const handleStopTracking = useCallback(() => {
    stopTracking();
  }, [stopTracking]);

  const handleToggleBackgroundTracking = useCallback(() => {
    if (backgroundTrackingEnabled) {
      void disableBackgroundTracking();
    } else {
      void enableBackgroundTracking();
    }
  }, [
    backgroundTrackingEnabled,
    disableBackgroundTracking,
    enableBackgroundTracking,
  ]);

  const feedLabel =
    feedStatus === "live"
      ? "Realtime"
      : feedStatus === "connecting"
        ? "Menghubungkan…"
        : feedSource === "cache"
          ? "Offline — cache lokal"
          : "Offline — data bawaan";

  return (
    <SafeAreaView
      style={[styles.safeArea, isDark && styles.safeAreaDark]}
      edges={["top", "right", "bottom", "left"]}
    >
      <PermissionOnboardingModal
        visible={onboardingVisible}
        onContinue={() => {
          setOnboardingVisible(false);
          void markOnboardingCompleted().catch(() => {
            // Abaikan error penyimpanan status onboarding.
          });
        }}
      />
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View
          style={[
            styles.layout,
            { flexDirection: isLandscape ? "row" : "column" },
          ]}
        >
          <View
            style={[
              styles.controlPanel,
              isDark && styles.controlPanelDark,
              isLandscape
                ? { width: panelExpanded ? panelWidth : 108 }
                : { height: panelExpanded ? panelHeight : 52 },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                panelExpanded ? "Perkecil panel kontrol" : "Buka panel kontrol"
              }
              onPress={() => setPanelExpanded((prev) => !prev)}
              style={[styles.sheetHandleRow, isDark && styles.sheetHandleDark]}
            >
              <View style={styles.sheetGrip} />
              <Text style={[styles.sheetLabel, isDark && styles.textDark]}>
                {panelExpanded ? "Sembunyikan Panel" : "Buka Panel Kontrol"}
              </Text>
            </Pressable>

            {panelExpanded ? (
              <ScrollView
                style={styles.flex}
                contentContainerStyle={[
                  styles.controlContent,
                  { padding: compactWidth ? 12 : 16 },
                ]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={
                  Platform.OS === "ios" ? "interactive" : "on-drag"
                }
                showsVerticalScrollIndicator={false}
              >
            <View style={styles.header}>
              <View style={styles.headerRow}>
                <View style={styles.headerText}>
                  <Text
                    style={[
                      styles.title,
                      { fontSize: fontScale > 1.2 ? 21 : 24 },
                    ]}
                  >
                    ResQMed
                  </Text>
                  <Text style={styles.subtitle}>
                    Smart Health & Emergency Response System
                  </Text>
                </View>
                <ActionButton
                  label="P3K"
                  onPress={() => router.push("/first-aid")}
                  containerStyle={styles.headerMiniButton}
                />
                <ActionButton
                  label="Privasi"
                  onPress={() => router.push("/privacy-storage")}
                  containerStyle={styles.privacyButton}
                />
              </View>
            </View>

            <PanicButton
              currentLocation={currentLocation}
              nearestFacilityName={nearestFacility?.name ?? null}
            />

            <View style={styles.feedStatus}>
              <View
                style={[
                  styles.statusDot,
                  feedStatus === "live"
                    ? styles.liveDot
                    : feedStatus === "offline"
                      ? styles.offlineDot
                      : styles.connectingDot,
                ]}
              />
              <Text style={styles.statusText} accessibilityLiveRegion="polite">
                Data fasilitas: {feedLabel}
              </Text>
            </View>
            <Text style={styles.helperText}>{backgroundSyncStatus}</Text>
            {feedStatus === "connecting" ? <FacilitySkeleton /> : null}

            <TextInput
              accessibilityLabel="Cari fasilitas darurat"
              value={query}
              onChangeText={setQuery}
              placeholder="Cari rumah sakit atau ambulans"
              placeholderTextColor="#64748b"
              style={styles.input}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            <View style={styles.filterRow}>
              {FACILITY_FILTERS.map((item) => (
                <ActionButton
                  key={item.key}
                  label={item.label}
                  variant={typeFilter === item.key ? "primary" : "secondary"}
                  onPress={() => setTypeFilter(item.key)}
                  containerStyle={styles.filterItem}
                />
              ))}
            </View>
            {filteredFacilities.length === 0 ? (
              <Text style={styles.statusText}>
                Fasilitas tidak ditemukan.
              </Text>
            ) : null}

            <View style={styles.geofenceRow}>
              <Text style={styles.helperStrong}>Radius geofence:</Text>
              <View style={styles.presetGroup}>
                {GEOFENCE_PRESETS.map((radius) => {
                  const active = geofenceRadiusMeters === radius;
                  return (
                    <ActionButton
                      key={radius}
                      label={`${(radius / 1_000).toFixed(radius % 1_000 === 0 ? 0 : 1)} km`}
                      variant={active ? "primary" : "secondary"}
                      onPress={() => setGeofenceRadiusMeters(radius)}
                      containerStyle={styles.presetButton}
                    />
                  );
                })}
              </View>
            </View>
            {geofenceAlertText ? (
              <View style={styles.geofenceBanner}>
                <Text style={styles.geofenceText}>{geofenceAlertText}</Text>
              </View>
            ) : null}

            {status === "idle" ? (
              <ActionButton
                label="Aktifkan lokasi darurat"
                onPress={handleStartTracking}
                variant="primary"
              />
            ) : null}
            {status === "requesting_permission" ? (
              <View style={styles.trackingRow}>
                <ActivityIndicator size="small" color="#0f766e" />
                <Text style={styles.statusText}>Meminta izin lokasi…</Text>
              </View>
            ) : null}
            {status === "denied" || status === "error" ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                {!canAskAgain ? (
                  <ActionButton
                    label="Buka Pengaturan"
                    onPress={() => void openLocationSettings()}
                  />
                ) : null}
              </View>
            ) : null}
            {isTracking ? (
              <View style={styles.trackingRow}>
                <Text style={styles.statusText}>
                  Pelacakan aktif
                  {activeGeofenceIds.length > 0
                    ? ` · ${activeGeofenceIds.length} fasilitas dalam radius`
                    : ""}
                </Text>
                <ActionButton label="Hentikan" onPress={handleStopTracking} />
              </View>
            ) : null}

            {Platform.OS !== "web" && isTracking ? (
              <ActionButton
                label={
                  backgroundTrackingEnabled
                    ? "Matikan siaga latar belakang"
                    : "Aktifkan siaga latar belakang"
                }
                onPress={handleToggleBackgroundTracking}
              />
            ) : null}

            {nearestFacility ? (
              <Text style={styles.nearestText}>
                Terdekat: {nearestFacility.name} —{" "}
                {formatDistance(nearestFacility.distanceMeters)}
              </Text>
            ) : null}

            {selectedFacility ? (
              <View style={styles.detailCard}>
                <Text style={styles.detailTitle}>{selectedFacility.name}</Text>
                <Text style={styles.detailText}>
                  {formatDistance(selectedFacility.distanceMeters)} ·{" "}
                  {selectedFacility.type === "ambulance"
                    ? "Ambulans"
                    : "Rumah Sakit"}
                </Text>
                <View style={styles.detailActions}>
                  <ActionButton
                    label="Arahkan di Maps"
                    onPress={() => {
                      void openExternalNavigation(
                        selectedFacility.latitude,
                        selectedFacility.longitude,
                        selectedFacility.name,
                      ).then((result) => {
                        if (!result.ok && result.error) {
                          setMilestoneError(result.error);
                        }
                      });
                    }}
                    containerStyle={styles.detailActionItem}
                  />
                  <ActionButton
                    label="Buka detail darurat"
                    onPress={() =>
                      router.push({
                        pathname: "/emergency-detail",
                        params: {
                          facilityId: selectedFacility.id,
                          facilityName: selectedFacility.name,
                          latitude: String(selectedFacility.latitude),
                          longitude: String(selectedFacility.longitude),
                        },
                      })
                    }
                    variant="primary"
                    containerStyle={styles.detailActionItem}
                  />
                </View>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Data medis darurat</Text>
            <Text style={styles.helperText}>
              Catatan disimpan aman hanya di perangkat ini (Keychain / Keystore).
            </Text>
            <TextInput
              accessibilityLabel="Catatan medis darurat"
              value={medicalNote}
              onChangeText={setMedicalNote}
              placeholder="Alergi atau kondisi penting (opsional)"
              placeholderTextColor="#64748b"
              style={[styles.input, styles.noteInput]}
              multiline
              textAlignVertical="top"
              returnKeyType="done"
            />
            <View style={styles.actionRow}>
              <ActionButton
                label="Simpan aman"
                onPress={() => void handleSaveMedicalNote()}
                variant="primary"
                containerStyle={styles.actionItem}
              />
              <ActionButton
                label="Baca"
                onPress={() => void handleReadMedicalNote()}
                containerStyle={styles.actionItem}
              />
              <ActionButton
                label="Foto medis"
                onPress={() => void handleCaptureMedicalPhoto()}
                containerStyle={styles.actionItem}
              />
            </View>
            {storedNote !== null ? (
              <Text style={styles.statusText}>
                Catatan tersimpan: {storedNote || "(kosong)"}
              </Text>
            ) : null}
            {mediaUri ? (
              <Image
                source={{ uri: mediaUri }}
                style={styles.mediaPreview}
                accessibilityLabel="Foto medis tersimpan lokal"
              />
            ) : null}
            {milestoneError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {milestoneError}
              </Text>
            ) : null}
              </ScrollView>
            ) : null}
          </View>

          <View
            style={[styles.mapContainer, !isLandscape && styles.portraitMap]}
          >
            <EmergencyMap
              userLocation={currentLocation}
              facilities={facilitiesWithDistance}
              geofenceRadiusMeters={geofenceRadiusMeters}
              activeGeofenceIds={activeGeofenceIds}
              onFacilityPress={handleFacilityPress}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: "#f8fafc" },
  safeAreaDark: { backgroundColor: "#020617" },
  keyboardAvoiding: { flex: 1 },
  layout: { flex: 1, gap: 8, paddingHorizontal: 8, paddingBottom: 8 },
  controlPanel: {
    flexShrink: 1,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
  },
  controlPanelDark: { backgroundColor: "#0f172a" },
  sheetHandleRow: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#cbd5e1",
    gap: 4,
  },
  sheetHandleDark: {
    borderBottomColor: "#334155",
  },
  sheetGrip: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#94a3b8",
  },
  sheetLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  textDark: {
    color: "#f8fafc",
  },
  controlContent: { gap: 10 },
  header: { gap: 3 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerText: { flex: 1 },
  headerMiniButton: { minWidth: 56 },
  privacyButton: { minWidth: 82 },
  title: { fontWeight: "800", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#64748b" },
  feedStatus: {
    minHeight: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  liveDot: { backgroundColor: "#16a34a" },
  offlineDot: { backgroundColor: "#f59e0b" },
  connectingDot: { backgroundColor: "#2563eb" },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 4,
  },
  helperText: { fontSize: 12, color: "#64748b", marginTop: -6 },
  helperStrong: { fontSize: 12, fontWeight: "700", color: "#334155" },
  geofenceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  presetGroup: { flexDirection: "row", gap: 6 },
  presetButton: { minWidth: 58 },
  geofenceBanner: {
    backgroundColor: "#ecfdf5",
    borderColor: "#10b981",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  geofenceText: { fontSize: 12, fontWeight: "700", color: "#065f46" },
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
  actionItem: { flexGrow: 1, flexBasis: 92 },
  filterRow: { flexDirection: "row", gap: 6 },
  filterItem: { flex: 1 },
  detailActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  detailActionItem: { flexGrow: 1, flexBasis: 130 },
  trackingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  errorBox: { gap: 8 },
  statusText: { fontSize: 14, color: "#334155", flexShrink: 1 },
  errorText: { fontSize: 13, color: "#b91c1c" },
  nearestText: { fontSize: 14, fontWeight: "700", color: "#0f766e" },
  mediaPreview: { width: 96, height: 96, borderRadius: 12 },
  mapContainer: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#e2e8f0",
  },
  portraitMap: { minHeight: 200 },
  detailCard: {
    padding: 14,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    gap: 8,
  },
  detailTitle: { fontSize: 17, fontWeight: "800", color: "#0f172a" },
  detailText: { fontSize: 14, color: "#475569" },
});
