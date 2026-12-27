import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import {
  isEmergencyFacility,
  isValidCoordinate,
  type EmergencyFacility,
  type EmergencyReport,
  type EmergencyReportEntry,
} from "../types/emergency";
import type { Coordinates } from "../utils/haversine";

export const BACKGROUND_CACHE_DIR = "resqmed-background";
export const FACILITIES_CACHE_FILE = "facilities-cache.json";
export const LATEST_LOCATION_FILE = "latest-location.json";
export const SYNC_STATUS_FILE = "sync-status.json";

const REPORTS_DIR_NAME = "emergency-reports";
const MEDIA_DIR_NAME = "emergency-media";

const SAFE_FILE_NAME = /^[a-zA-Z0-9._-]+$/;
const ALLOWED_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "heic"]);

const isNativeFileSystemSupported = Platform.OS !== "web";

function ensureDirectory(base: Directory, folderName: string): Directory {
  const directory = new Directory(base, folderName);
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }
  return directory;
}

function getReportsDirectory(): Directory {
  return ensureDirectory(Paths.document, REPORTS_DIR_NAME);
}

function getMediaDirectory(): Directory {
  return ensureDirectory(Paths.document, MEDIA_DIR_NAME);
}

export function getBackgroundCacheDirectory(): Directory {
  return ensureDirectory(Paths.cache, BACKGROUND_CACHE_DIR);
}

function sanitizeFileName(rawName: string): string {
  const baseName = rawName.split(/[\\/]/).pop()?.trim() ?? "";
  if (
    !baseName ||
    baseName.includes("..") ||
    baseName.startsWith(".") ||
    !SAFE_FILE_NAME.test(baseName)
  ) {
    throw new Error("Nama berkas tidak aman atau tidak valid.");
  }
  return baseName;
}

function extractSafeImageExtension(sourceUri: string): string {
  const candidate = sourceUri
    .split("?")[0]
    ?.split(".")
    .pop()
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (candidate && ALLOWED_IMAGE_EXTENSIONS.has(candidate)) {
    return candidate;
  }
  return "jpg";
}

function generateUniqueSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

/**
 * Menyimpan laporan darurat ke Scoped Storage `documentDirectory/emergency-reports`.
 */
export async function saveEmergencyReport(
  report: EmergencyReport,
): Promise<EmergencyReportEntry> {
  if (!isNativeFileSystemSupported) {
    throw new Error("Penyimpanan dokumen sandbox hanya tersedia di perangkat iOS/Android.");
  }

  const directory = getReportsDirectory();
  const timestamp = report.createdAt.replace(/[:.]/g, "-");
  const fileName = sanitizeFileName(`report-${timestamp}-${generateUniqueSuffix()}.json`);
  const file = new File(directory, fileName);

  const payload: EmergencyReport = {
    ...report,
    syncStatus: report.syncStatus ?? "pending",
  };
  file.create({ overwrite: true });
  await file.write(JSON.stringify(payload, null, 2));

  return { fileName, uri: file.uri, report: payload };
}

/**
 * Membaca seluruh laporan darurat secara asinkron (non-blocking terhadap UI thread).
 */
export async function listEmergencyReportsAsync(): Promise<{
  entries: EmergencyReportEntry[];
  corruptedCount: number;
}> {
  if (!isNativeFileSystemSupported) {
    return { entries: [], corruptedCount: 0 };
  }

  const directory = getReportsDirectory();
  const jsonFiles = directory
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .filter((file) => file.extension === ".json");

  let corruptedCount = 0;
  const entries: EmergencyReportEntry[] = [];

  for (const file of jsonFiles) {
    try {
      const content = await file.text();
      const parsed = JSON.parse(content) as Partial<EmergencyReport>;
      if (
        typeof parsed.facilityId === "string" &&
        typeof parsed.facilityName === "string" &&
        typeof parsed.createdAt === "string"
      ) {
        entries.push({
          fileName: file.name,
          uri: file.uri,
          report: {
            facilityId: parsed.facilityId,
            facilityName: parsed.facilityName,
            note: typeof parsed.note === "string" ? parsed.note : "",
            latitude:
              typeof parsed.latitude === "number" && Number.isFinite(parsed.latitude)
                ? parsed.latitude
                : null,
            longitude:
              typeof parsed.longitude === "number" && Number.isFinite(parsed.longitude)
                ? parsed.longitude
                : null,
            photoUri: typeof parsed.photoUri === "string" ? parsed.photoUri : null,
            createdAt: parsed.createdAt,
            syncStatus: parsed.syncStatus === "synced" ? "synced" : "pending",
          },
        });
      } else {
        corruptedCount += 1;
      }
    } catch {
      corruptedCount += 1;
    }
  }

  entries.sort((a, b) => b.report.createdAt.localeCompare(a.report.createdAt));
  return { entries, corruptedCount };
}

/**
 * Memformat satu laporan darurat menjadi teks siap kirim melalui Share Sheet / SMS.
 */
export function formatReportForSharing(entry: EmergencyReportEntry): string {
  const { report } = entry;
  const dateLabel = new Date(report.createdAt).toLocaleString("id-ID");
  const coordLine =
    report.latitude !== null && report.longitude !== null
      ? `Koordinat: ${report.latitude.toFixed(6)}, ${report.longitude.toFixed(6)}\nPeta: https://maps.google.com/?q=${report.latitude},${report.longitude}`
      : "Koordinat: tidak tersedia";
  const statusLine =
    report.syncStatus === "synced" ? "Terkirim" : "Menunggu Sinyal";

  return [
    `LAPORAN DARURAT RESQMED`,
    `Fasilitas: ${report.facilityName}`,
    `Waktu: ${dateLabel}`,
    `Status: ${statusLine}`,
    `Catatan: ${report.note || "-"}`,
    coordLine,
  ].join("\n");
}

/**
 * Menghapus satu laporan offline dari Scoped Storage dengan validasi nama berkas.
 */
export async function deleteEmergencyReport(fileName: string): Promise<void> {
  if (!isNativeFileSystemSupported) {
    throw new Error("Penghapusan dokumen hanya tersedia di perangkat iOS/Android.");
  }

  const safeName = sanitizeFileName(fileName);
  const directory = getReportsDirectory();
  const file = new File(directory, safeName);
  if (file.exists) {
    file.delete();
  }
}

/**
 * Menyalin foto medis/bukti dari cache kamera ke sandbox aplikasi
 * `documentDirectory/emergency-media` dengan proteksi path traversal.
 */
export async function saveEmergencyPhoto(
  sourceUri: string,
  requestedName?: string,
): Promise<string> {
  if (!isNativeFileSystemSupported) {
    throw new Error("Penyimpanan media sandbox hanya tersedia di perangkat iOS/Android.");
  }

  if (!sourceUri || sourceUri.trim().length === 0) {
    throw new Error("Lokasi foto sumber tidak valid.");
  }

  const directory = getMediaDirectory();
  let safeName: string;

  if (requestedName) {
    const cleaned = sanitizeFileName(requestedName);
    const ext = extractSafeImageExtension(cleaned);
    const stem = cleaned.replace(/\.[^.]+$/, "");
    safeName = sanitizeFileName(`${stem}.${ext}`);
  } else {
    const ext = extractSafeImageExtension(sourceUri);
    safeName = sanitizeFileName(`emergency-${Date.now()}-${generateUniqueSuffix()}.${ext}`);
  }

  const source = new File(sourceUri);
  const destination = new File(directory, safeName);
  await source.copy(destination, { overwrite: true });
  return destination.uri;
}

/**
 * Menampilkan daftar URI foto tersimpan di folder privat `emergency-media`.
 */
export async function listEmergencyMediaAsync(): Promise<string[]> {
  if (!isNativeFileSystemSupported) {
    return [];
  }

  const directory = getMediaDirectory();
  return directory
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((file) => file.uri);
}

/**
 * Menyimpan cache fasilitas terakhir dari Supabase ke `cache/resqmed-background/facilities-cache.json`.
 */
export async function saveCachedFacilities(
  facilities: readonly EmergencyFacility[],
): Promise<void> {
  if (!isNativeFileSystemSupported) {
    return;
  }

  const valid = facilities.filter(isEmergencyFacility);
  const file = new File(getBackgroundCacheDirectory(), FACILITIES_CACHE_FILE);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(valid, null, 2));
}

/**
 * Membaca cache fasilitas offline yang ditulis background sync atau sesi live sebelumnya.
 */
export async function readCachedFacilities(): Promise<EmergencyFacility[] | null> {
  if (!isNativeFileSystemSupported) {
    return null;
  }

  try {
    const file = new File(getBackgroundCacheDirectory(), FACILITIES_CACHE_FILE);
    if (!file.exists) {
      return null;
    }

    const parsed = JSON.parse(await file.text());
    if (!Array.isArray(parsed)) {
      return null;
    }

    const valid = parsed.filter(isEmergencyFacility);
    return valid.length > 0 ? valid : null;
  } catch {
    return null;
  }
}

/**
 * Membaca koordinat terakhir yang disimpan oleh background location task.
 */
export async function readLatestBackgroundLocation(): Promise<
  (Coordinates & { recordedAt: string }) | null
> {
  if (!isNativeFileSystemSupported) {
    return null;
  }

  try {
    const file = new File(getBackgroundCacheDirectory(), LATEST_LOCATION_FILE);
    if (!file.exists) {
      return null;
    }

    const parsed = JSON.parse(await file.text()) as {
      latitude?: unknown;
      longitude?: unknown;
      recordedAt?: unknown;
    };

    if (
      typeof parsed.latitude === "number" &&
      typeof parsed.longitude === "number" &&
      isValidCoordinate({ latitude: parsed.latitude, longitude: parsed.longitude })
    ) {
      return {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        recordedAt:
          typeof parsed.recordedAt === "string"
            ? parsed.recordedAt
            : new Date().toISOString(),
      };
    }

    return null;
  } catch {
    return null;
  }
}
