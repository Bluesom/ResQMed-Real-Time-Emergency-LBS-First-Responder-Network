import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const isNative = Platform.OS === "ios" || Platform.OS === "android";

/** SecureStore uses Keychain on iOS and Android Keystore-backed encryption. */
export async function saveSensitiveValue(key: string, value: string): Promise<void> {
  if (!isNative) throw new Error("Penyimpanan aman hanya tersedia di perangkat iOS/Android.");
  await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function readSensitiveValue(key: string): Promise<string | null> {
  if (!isNative) throw new Error("Penyimpanan aman hanya tersedia di perangkat iOS/Android.");
  return SecureStore.getItemAsync(key);
}

export async function deleteSensitiveValue(key: string): Promise<void> {
  if (!isNative) throw new Error("Penyimpanan aman hanya tersedia di perangkat iOS/Android.");
  await SecureStore.deleteItemAsync(key);
}
