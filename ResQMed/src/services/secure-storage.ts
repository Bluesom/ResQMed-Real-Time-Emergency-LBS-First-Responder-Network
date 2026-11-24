import * as SecureStore from "expo-secure-store";

export type MedicalProfile = {
  fullName: string;
  nik: string;
  bloodType: string;
  emergencyContact: string;
};

const MEDICAL_PROFILE_KEY = "resqmed.medical-profile";

export async function saveMedicalProfile(profile: MedicalProfile): Promise<void> {
  await SecureStore.setItemAsync(
    MEDICAL_PROFILE_KEY,
    JSON.stringify(profile),
  );
}

export async function loadMedicalProfile(): Promise<MedicalProfile | null> {
  const value = await SecureStore.getItemAsync(MEDICAL_PROFILE_KEY);

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as MedicalProfile;
  } catch {
    await SecureStore.deleteItemAsync(MEDICAL_PROFILE_KEY);
    return null;
  }
}

export async function clearMedicalProfile(): Promise<void> {
  await SecureStore.deleteItemAsync(MEDICAL_PROFILE_KEY);
}
