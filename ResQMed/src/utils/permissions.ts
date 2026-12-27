import { Alert, Linking, Platform } from "react-native";

/**
 * Membuka halaman Pengaturan aplikasi sistem (iOS Settings / Android App Info).
 */
export async function openAppSettings(): Promise<boolean> {
  if (Platform.OS === "web") {
    return false;
  }

  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}

/**
 * Menampilkan dialog edukatif ketika izin ditolak secara permanen
 * (`canAskAgain === false`), mengarahkan pengguna ke Pengaturan perangkat.
 */
export function promptOpenSettings(title: string, message: string): void {
  if (Platform.OS === "web") {
    return;
  }

  Alert.alert(title, message, [
    { text: "Nanti", style: "cancel" },
    {
      text: "Buka Pengaturan",
      onPress: () => {
        void openAppSettings();
      },
    },
  ]);
}

/**
 * Membuka aplikasi telepon sistem untuk nomor darurat (iOS & Android).
 */
export async function dialEmergencyNumber(
  phoneNumber: string,
): Promise<{ ok: boolean; error?: string }> {
  const sanitized = phoneNumber.replace(/[^\d+]/g, "");
  if (!sanitized) {
    return { ok: false, error: "Nomor darurat tidak valid." };
  }

  if (Platform.OS === "web") {
    return {
      ok: false,
      error: `Silakan hubungi ${sanitized} langsung dari perangkat telepon.`,
    };
  }

  const url = `tel:${sanitized}`;
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      return {
        ok: false,
        error: `Perangkat ini tidak mendukung panggilan otomatis. Hubungi ${sanitized} secara manual.`,
      };
    }

    await Linking.openURL(url);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : `Gagal membuka panggilan ke ${sanitized}.`,
    };
  }
}

/**
 * Membuka navigasi rute turn-by-turn ke Apple Maps (iOS) atau Google Maps (Android).
 */
export async function openExternalNavigation(
  latitude: number,
  longitude: number,
  label: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { ok: false, error: "Koordinat fasilitas tidak valid." };
  }

  const encodedLabel = encodeURIComponent(label);
  const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  const nativeUrl =
    Platform.OS === "ios"
      ? `maps://?daddr=${latitude},${longitude}&q=${encodedLabel}`
      : Platform.OS === "android"
        ? `google.navigation:q=${latitude},${longitude}`
        : webUrl;

  try {
    const supported = await Linking.canOpenURL(nativeUrl);
    await Linking.openURL(supported ? nativeUrl : webUrl);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Gagal membuka aplikasi navigasi peta.",
    };
  }
}
