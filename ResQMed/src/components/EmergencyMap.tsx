import { memo, useCallback, useMemo } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import MapView, {
  Callout,
  Circle,
  Marker,
  PROVIDER_GOOGLE,
  type MapPressEvent,
  type Region,
} from "react-native-maps";

import { DEFAULT_GEOFENCE_RADIUS_METERS } from "../constants/emergency";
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

const DEFAULT_REGION: Region = {
  latitude: -7.9666,
  longitude: 112.6326,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const FacilityMarker = memo(function FacilityMarker({
  facility,
  inGeofence,
  onPress,
}: {
  facility: EmergencyFacilityWithDistance;
  inGeofence: boolean;
  onPress: (facility: EmergencyFacilityWithDistance) => void;
}) {
  const handlePress = useCallback(() => {
    onPress(facility);
  }, [facility, onPress]);

  const isAmbulance = facility.type === "ambulance";
  const pinColor = inGeofence
    ? "#059669"
    : isAmbulance
      ? "#ef4444"
      : "#2563eb";

  return (
    <Marker
      coordinate={{
        latitude: facility.latitude,
        longitude: facility.longitude,
      }}
      title={facility.name}
      description={`${formatDistance(facility.distanceMeters)} dari lokasi Anda${inGeofence ? " · Di dalam geofence" : ""}`}
      pinColor={pinColor}
      onPress={handlePress}
    >
      <Callout>
        <View style={styles.calloutContainer}>
          <Text style={styles.calloutTitle}>{facility.name}</Text>
          <Text style={styles.calloutText}>{facility.address}</Text>
          <Text style={styles.calloutDistance}>
            {formatDistance(facility.distanceMeters)}
            {inGeofence ? " (Area Terdekat)" : ""}
          </Text>
        </View>
      </Callout>
    </Marker>
  );
});

function EmergencyMapBase({
  userLocation,
  facilities,
  geofenceRadiusMeters = DEFAULT_GEOFENCE_RADIUS_METERS,
  activeGeofenceIds = [],
  onFacilityPress,
  onMapPress,
}: EmergencyMapProps) {
  const handleFacilityPress = useCallback(
    (facility: EmergencyFacilityWithDistance) => {
      onFacilityPress?.(facility);
    },
    [onFacilityPress],
  );

  const handleMapPress = useCallback(
    (event: MapPressEvent) => {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      onMapPress?.({ latitude, longitude });
    },
    [onMapPress],
  );

  const initialRegion = useMemo<Region>(() => {
    if (!userLocation) {
      return DEFAULT_REGION;
    }

    return {
      latitude: userLocation.latitude,
      longitude: userLocation.longitude,
      latitudeDelta: 0.03,
      longitudeDelta: 0.03,
    };
  }, [userLocation]);

  const activeSet = useMemo(
    () => new Set(activeGeofenceIds),
    [activeGeofenceIds],
  );

  const facilityMarkers = useMemo(
    () =>
      facilities.map((facility) => (
        <FacilityMarker
          key={facility.id}
          facility={facility}
          inGeofence={activeSet.has(facility.id)}
          onPress={handleFacilityPress}
        />
      )),
    [activeSet, facilities, handleFacilityPress],
  );

  return (
    <MapView
      style={styles.map}
      initialRegion={initialRegion}
      showsUserLocation={Boolean(userLocation)}
      showsMyLocationButton={Platform.OS === "android"}
      onPress={handleMapPress}
      // iOS memakai Apple Maps bawaan; Android memakai Google Maps SDK.
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
    >
      {userLocation ? (
        <>
          <Circle
            center={userLocation}
            radius={geofenceRadiusMeters}
            strokeColor="rgba(15, 118, 110, 0.7)"
            fillColor="rgba(20, 184, 166, 0.14)"
            strokeWidth={2}
          />
          <Marker
            coordinate={userLocation}
            title="Posisi Anda"
            description="Lokasi pengguna/korban saat ini"
            pinColor="#16a34a"
          />
        </>
      ) : null}

      {facilityMarkers}
    </MapView>
  );
}

export const EmergencyMap = memo(EmergencyMapBase);

const styles = StyleSheet.create({
  map: {
    flex: 1,
    width: "100%",
  },
  calloutContainer: {
    maxWidth: 240,
    padding: 8,
  },
  calloutTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  calloutText: {
    marginTop: 4,
    fontSize: 13,
    color: "#374151",
  },
  calloutDistance: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: "700",
    color: "#dc2626",
  },
});
