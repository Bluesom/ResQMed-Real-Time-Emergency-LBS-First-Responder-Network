import { memo, useCallback } from "react";
import { Alert, Pressable, Share, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import type { Coordinates } from "../utils/haversine";
import { triggerPanicHaptic } from "../utils/haptics";
import { dialEmergencyNumber } from "../utils/permissions";

type PanicButtonProps = {
  currentLocation: Coordinates | null;
  nearestFacilityName?: string | null;
};

/**
 * One-Tap Panic Button (SDG 3): panggilan cepat 118 dan berbagi koordinat GPS darurat.
 */
function PanicButtonBase({
  currentLocation,
  nearestFacilityName,
}: PanicButtonProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePanicCall = useCallback(async () => {
    triggerPanicHaptic();
    const result = await dialEmergencyNumber("118");
    if (!result.ok && result.error) {
      Alert.alert("Panggilan Darurat 118", result.error);
    }
  }, []);

  const handleShareLocation = useCallback(async () => {
    const coordText = currentLocation
      ? `${currentLocation.latitude.toFixed(6)}, ${currentLocation.longitude.toFixed(6)}\nPeta: https://maps.google.com/?q=${currentLocation.latitude},${currentLocation.longitude}`
      : "Koordinat GPS belum aktif.";
    const nearestText = nearestFacilityName
      ? `\nFasilitas terdekat: ${nearestFacilityName}`
      : "";

    try {
      await Share.share({
        title: "Peringatan Darurat ResQMed",
        message: `DARURAT MEDIS! Mohon bantuan segera.\nLokasi: ${coordText}${nearestText}`,
      });
    } catch (error) {
      Alert.alert(
        "Gagal Membagikan Lokasi",
        error instanceof Error ? error.message : "Terjadi kesalahan saat berbagi.",
      );
    }
  }, [currentLocation, nearestFacilityName]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.panicWrapper, animatedStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tombol panik darurat, hubungi ambulans 118"
          onPress={() => void handlePanicCall()}
          // Reanimated shared-value writes run on the UI thread by design.
          // eslint-disable-next-line react-hooks/immutability
          onPressIn={() => { scale.value = withSpring(0.96); }}
          // eslint-disable-next-line react-hooks/immutability
          onPressOut={() => { scale.value = withSpring(1); }}
          style={({ pressed }) => [styles.panicButton, pressed && styles.pressed]}
        >
          <Text style={styles.panicLabel}>PANIK · 118</Text>
          <Text style={styles.panicSub}>Satu ketuk panggil ambulans</Text>
        </Pressable>
      </Animated.View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bagikan koordinat lokasi darurat"
        onPress={() => void handleShareLocation()}
        style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
      >
        <Text style={styles.shareLabel}>Kirim Lokasi</Text>
      </Pressable>
    </View>
  );
}

export const PanicButton = memo(PanicButtonBase);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 8,
    alignItems: "stretch",
  },
  panicWrapper: {
    flex: 1.6,
    minWidth: 0,
  },
  panicButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: "#b91c1c",
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  panicLabel: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  panicSub: {
    color: "#fee2e2",
    fontSize: 11,
    fontWeight: "600",
  },
  shareButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: "#1e293b",
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  shareLabel: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.85,
  },
});
