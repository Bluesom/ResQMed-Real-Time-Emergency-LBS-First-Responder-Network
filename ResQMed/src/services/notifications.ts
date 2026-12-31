import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Meminta izin notifikasi lokal secara Just-In-Time (iOS & Android).
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }

    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

/**
 * Mengirim notifikasi lokal ketika pengguna memasuki radius geofence
 * rumah sakit atau ambulans terdekat.
 */
export async function sendGeofenceNotification(
  facilityName: string,
  distanceText: string,
): Promise<void> {
  if (Platform.OS === "web") {
    return;
  }

  try {
    const allowed = await ensureNotificationPermission();
    if (!allowed) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Area Fasilitas Darurat Terdekat",
        body: `Anda memasuki radius ${distanceText} dari ${facilityName}.`,
        sound: "default",
      },
      trigger: null,
    });
  } catch (error) {
    console.warn("ResQMed geofence notification failed:", error);
  }
}
