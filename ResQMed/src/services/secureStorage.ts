import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

import type { EmergencyContact, MedicalProfile } from "../types/emergency";

export type { MedicalProfile };

export const MEDICAL_PROFILE_KEY = "resqmed.medical-profile";
export const MEDICAL_NOTE_KEY = "resqmed.medical-note";
export const EMERGENCY_CONTACTS_KEY = "resqmed.emergency-contacts";
export const ONBOARDING_COMPLETED_KEY = "resqmed.onboarding-completed";

const isNativeSecureStoreSupported =
  Platform.OS === "ios" || Platform.OS === "android";

const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

function assertNativePlatform(): void {
  if (!isNativeSecureStoreSupported) {
    throw new Error(
      "Penyimpanan terenkripsi hardware hanya tersedia di perangkat iOS/Android.",
    );
  }
}

export function isSecureStoreAvailable(): boolean {
  return isNativeSecureStoreSupported;
}

/**
 * Menyimpan string sensitif ke hardware-backed storage
 * (iOS Keychain / Android Keystore) tanpa fallback plaintext.
 */
export async function saveSensitiveValue(
  key: string,
  value: string,
): Promise<void> {
  assertNativePlatform();
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
    throw new Error("Kunci penyimpanan aman tidak valid.");
  }
  await SecureStore.setItemAsync(key, value, SECURE_OPTIONS);
}

export async function readSensitiveValue(key: string): Promise<string | null> {
  assertNativePlatform();
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
    throw new Error("Kunci penyimpanan aman tidak valid.");
  }
  return SecureStore.getItemAsync(key, SECURE_OPTIONS);
}

export async function deleteSensitiveValue(key: string): Promise<void> {
  assertNativePlatform();
  if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) {
    throw new Error("Kunci penyimpanan aman tidak valid.");
  }
  await SecureStore.deleteItemAsync(key, SECURE_OPTIONS);
}

export function validateMedicalProfile(profile: MedicalProfile): {
  normalized: MedicalProfile;
  error: string | null;
} {
  const normalized: MedicalProfile = {
    fullName: profile.fullName.trim(),
    nik: profile.nik.replace(/\s+/g, "").trim(),
    bloodType: profile.bloodType.trim().toUpperCase(),
    emergencyContact: profile.emergencyContact.replace(/[^\d+\-\s]/g, "").trim(),
  };

  if (normalized.nik.length > 0 && !/^\d{16}$/.test(normalized.nik)) {
    return {
      normalized,
      error: "NIK harus terdiri dari tepat 16 digit angka (atau kosongkan sementara).",
    };
  }

  const validBloodTypes = new Set([
    "",
    "A",
    "B",
    "AB",
    "O",
    "A+",
    "A-",
    "B+",
    "B-",
    "AB+",
    "AB-",
    "O+",
    "O-",
  ]);
  if (!validBloodTypes.has(normalized.bloodType)) {
    return {
      normalized,
      error: "Golongan darah tidak valid. Gunakan A, B, AB, atau O (opsional +/-).",
    };
  }

  if (
    normalized.emergencyContact.length > 0 &&
    normalized.emergencyContact.replace(/\D/g, "").length < 3
  ) {
    return {
      normalized,
      error: "Nomor kontak darurat minimal terdiri dari 3 digit.",
    };
  }

  return { normalized, error: null };
}

export async function saveMedicalProfile(
  profile: MedicalProfile,
): Promise<MedicalProfile> {
  const { normalized, error } = validateMedicalProfile(profile);
  if (error) {
    throw new Error(error);
  }
  await saveSensitiveValue(MEDICAL_PROFILE_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function loadMedicalProfile(): Promise<{
  profile: MedicalProfile | null;
  warning: string | null;
}> {
  if (!isNativeSecureStoreSupported) {
    return {
      profile: null,
      warning: "SecureStore tidak tersedia di platform web.",
    };
  }

  const raw = await readSensitiveValue(MEDICAL_PROFILE_KEY);
  if (!raw) {
    return { profile: null, warning: null };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<MedicalProfile>;
    return {
      profile: {
        fullName: typeof parsed.fullName === "string" ? parsed.fullName : "",
        nik: typeof parsed.nik === "string" ? parsed.nik : "",
        bloodType: typeof parsed.bloodType === "string" ? parsed.bloodType : "",
        emergencyContact:
          typeof parsed.emergencyContact === "string"
            ? parsed.emergencyContact
            : "",
      },
      warning: null,
    };
  } catch {
    return {
      profile: null,
      warning:
        "Format profil medis tersimpan tidak valid. Silakan simpan ulang atau hapus data lama.",
    };
  }
}

export async function clearMedicalProfile(): Promise<void> {
  await deleteSensitiveValue(MEDICAL_PROFILE_KEY);
}

export async function isOnboardingCompleted(): Promise<boolean> {
  if (!isNativeSecureStoreSupported) {
    return true;
  }
  try {
    const value = await readSensitiveValue(ONBOARDING_COMPLETED_KEY);
    return value === "true";
  } catch {
    return false;
  }
}

export async function markOnboardingCompleted(): Promise<void> {
  if (!isNativeSecureStoreSupported) {
    return;
  }
  await saveSensitiveValue(ONBOARDING_COMPLETED_KEY, "true");
}

export async function savePersonalEmergencyContacts(
  contacts: readonly EmergencyContact[],
): Promise<void> {
  const cleaned = contacts
    .filter((c) => c.category === "personal")
    .map((c) => ({
      id: c.id,
      name: c.name.trim(),
      phone: c.phone.replace(/[^\d+\-\s]/g, "").trim(),
      category: "personal" as const,
      description: c.description?.trim(),
    }))
    .filter((c) => c.name.length > 0 && c.phone.replace(/\D/g, "").length >= 3);

  await saveSensitiveValue(EMERGENCY_CONTACTS_KEY, JSON.stringify(cleaned));
}

export async function loadPersonalEmergencyContacts(): Promise<{
  contacts: EmergencyContact[];
  warning: string | null;
}> {
  if (!isNativeSecureStoreSupported) {
    return { contacts: [], warning: null };
  }

  const raw = await readSensitiveValue(EMERGENCY_CONTACTS_KEY);
  if (!raw) {
    return { contacts: [], warning: null };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        contacts: [],
        warning: "Data kontak darurat tersimpan tidak valid.",
      };
    }

    const contacts = parsed.filter(
      (item): item is EmergencyContact =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.phone === "string" &&
        item.category === "personal",
    );

    return { contacts, warning: null };
  } catch {
    return {
      contacts: [],
      warning: "Kontak darurat tidak dapat dibaca. Silakan simpan ulang.",
    };
  }
}
