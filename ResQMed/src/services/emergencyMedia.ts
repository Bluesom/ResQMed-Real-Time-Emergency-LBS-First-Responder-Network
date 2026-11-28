import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const mediaDirectory = new Directory(Paths.document, "emergency-media");

/** Copies picker cache media into the app-private document sandbox. */
export async function saveEmergencyMedia(sourceUri: string): Promise<string> {
  if (Platform.OS === "web") throw new Error("Penyimpanan dokumen sandbox hanya tersedia di perangkat.");
  if (!mediaDirectory.exists) mediaDirectory.create({ idempotent: true, intermediates: true });
  const extension = sourceUri.split("?")[0]?.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
  const destination = new File(mediaDirectory, `emergency-${Date.now()}.${extension}`);
  await new File(sourceUri).copy(destination);
  return destination.uri;
}

/** Returns only files in the app-private emergency media folder. */
export function listEmergencyMedia(): string[] {
  if (Platform.OS === "web" || !mediaDirectory.exists) return [];
  return mediaDirectory.list().filter((entry): entry is File => entry instanceof File).map((file) => file.uri);
}
