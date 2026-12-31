import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * Getaran tegas untuk aksi darurat seperti menekan tombol PANIK · 118.
 */
export function triggerPanicHaptic(): void {
  if (Platform.OS === "web") return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
    () => {
      // Abaikan jika perangkat tidak mendukung haptic engine.
    },
  );
}

/**
 * Getaran halus saat memasuki zona geofence rumah sakit / ambulans.
 */
export function triggerGeofenceHaptic(): void {
  if (Platform.OS === "web") return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {
    // Abaikan jika perangkat tidak mendukung haptic engine.
  });
}
