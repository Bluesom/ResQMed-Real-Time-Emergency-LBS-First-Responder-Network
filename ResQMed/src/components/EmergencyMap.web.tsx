import { memo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { EmergencyFacilityWithDistance } from "../types/emergency";
import { formatDistance } from "../utils/haversine";

export type EmergencyMapProps = {
  userLocation: {
    latitude: number;
    longitude: number;
  } | null;
  facilities: readonly EmergencyFacilityWithDistance[];
  geofenceRadiusMeters?: number;
  activeGeofenceIds?: readonly string[];
  onFacilityPress?: (facility: EmergencyFacilityWithDistance) => void;
  onMapPress?: (coordinates: { latitude: number; longitude: number }) => void;
};

function EmergencyMapWebBase({
  userLocation,
  facilities,
}: EmergencyMapProps) {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Peta Interaktif (Mode Web)</Text>
      <Text style={styles.subtitle}>
        Peta native Apple Maps / Google Maps hanya tersedia di aplikasi iOS dan Android.
      </Text>
      {userLocation ? (
        <Text style={styles.coords}>
          Koordinat Anda: {userLocation.latitude.toFixed(5)},{" "}
          {userLocation.longitude.toFixed(5)}
        </Text>
      ) : null}
      {facilities.map((facility) => (
        <View key={facility.id} style={styles.card}>
          <Text style={styles.name}>{facility.name}</Text>
          <Text style={styles.meta}>
            {facility.address} · {formatDistance(facility.distanceMeters)}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

export const EmergencyMap = memo(EmergencyMapWebBase);

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  title: { fontSize: 16, fontWeight: "800", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#475569" },
  coords: { fontSize: 12, fontWeight: "600", color: "#0f766e" },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  name: { fontWeight: "700", color: "#0f172a" },
  meta: { fontSize: 12, color: "#475569", marginTop: 2 },
});
