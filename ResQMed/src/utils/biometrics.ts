import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

export type BiometricResult = {
  unlocked: boolean;
  message?: string;
};

/**
 * Meminta autentikasi biometrik opsional (Face ID / Touch ID / Fingerprint)
 * untuk membuka data medis sensitif (NIK & profil).
 * Jika perangkat tidak mendukung biometrik, akses tetap dibuka dengan aman
 * agar pengguna dalam kondisi darurat tidak pernah terkunci.
 */
export async function authenticateForMedicalAccess(): Promise<BiometricResult> {
  if (Platform.OS === "web") {
    return {
      unlocked: true,
      message: "Biometrik tidak tersedia di platform web.",
    };
  }

  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    if (!hasHardware) {
      return {
        unlocked: true,
        message: "Perangkat tidak memiliki sensor biometrik.",
      };
    }

    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!isEnrolled) {
      return {
        unlocked: true,
        message: "Biometrik belum diaktifkan di Pengaturan perangkat.",
      };
    }

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Verifikasi identitas untuk membuka profil medis ResQMed",
      cancelLabel: "Batal",
      fallbackLabel: "Gunakan Kode Sandi",
      disableDeviceFallback: false,
    });

    if (result.success) {
      return { unlocked: true };
    }

    return {
      unlocked: false,
      message: "Autentikasi dibatalkan atau gagal.",
    };
  } catch (error) {
    return {
      unlocked: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menjalankan verifikasi biometrik.",
    };
  }
}
