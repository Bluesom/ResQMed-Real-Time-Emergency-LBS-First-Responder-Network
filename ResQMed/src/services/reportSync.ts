import { createClient } from "@supabase/supabase-js";

import type { EmergencyReportEntry } from "../types/emergency";
import { hasRealtimeConfiguration } from "./facilityRealtime";

export const MAX_NOTE_LENGTH = 1_000;
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PHOTO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function validatePhotoUpload(
  mimeType: string | null | undefined,
  sizeBytes: number | null | undefined,
): { valid: boolean; error: string | null } {
  if (mimeType && !ALLOWED_PHOTO_MIME_TYPES.has(mimeType.toLowerCase())) {
    return {
      valid: false,
      error: "Format foto tidak didukung. Gunakan JPEG, PNG, atau WebP.",
    };
  }
  if (
    typeof sizeBytes === "number" &&
    (sizeBytes <= 0 || sizeBytes > MAX_PHOTO_SIZE_BYTES)
  ) {
    return {
      valid: false,
      error: "Ukuran foto melebihi batas maksimal 5 MB.",
    };
  }
  return { valid: true, error: null };
}

export function validateReportPayload(entry: EmergencyReportEntry): {
  valid: boolean;
  error: string | null;
} {
  const { report } = entry;
  if (!report.facilityId.trim() || !report.facilityName.trim()) {
    return { valid: false, error: "Identitas fasilitas wajib terisi." };
  }
  if (report.note.length > MAX_NOTE_LENGTH) {
    return {
      valid: false,
      error: `Catatan laporan maksimal ${MAX_NOTE_LENGTH} karakter.`,
    };
  }
  if (
    report.latitude !== null &&
    (!Number.isFinite(report.latitude) ||
      report.latitude < -90 ||
      report.latitude > 90)
  ) {
    return { valid: false, error: "Latitude laporan tidak valid." };
  }
  if (
    report.longitude !== null &&
    (!Number.isFinite(report.longitude) ||
      report.longitude < -180 ||
      report.longitude > 180)
  ) {
    return { valid: false, error: "Longitude laporan tidak valid." };
  }
  return { valid: true, error: null };
}

export type SyncResult = {
  syncedFileNames: string[];
  failedCount: number;
  message: string;
};

/**
 * Mengirim antrean laporan offline (`syncStatus === "pending"`) ke tabel privat
 * Supabase `public.emergency_reports` menggunakan idempotency key `client_report_id`
 * dan memanggil Edge Function `dispatch-emergency` bila sesi pengguna terautentikasi.
 */
export async function syncPendingReports(
  entries: readonly EmergencyReportEntry[],
): Promise<SyncResult> {
  const pending = entries.filter(
    (entry) => entry.report.syncStatus !== "synced",
  );
  if (pending.length === 0) {
    return {
      syncedFileNames: [],
      failedCount: 0,
      message: "Semua laporan sudah tersinkronisasi.",
    };
  }

  if (!hasRealtimeConfiguration()) {
    return {
      syncedFileNames: [],
      failedCount: pending.length,
      message: "Supabase belum dikonfigurasi. Laporan tetap aman secara offline.",
    };
  }

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL!.trim().replace(/\/+$/, "");
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!.trim();
  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) {
    return {
      syncedFileNames: [],
      failedCount: pending.length,
      message:
        "Login akun belum aktif untuk sinkronisasi privat. Laporan tetap tersimpan offline.",
    };
  }

  const syncedFileNames: string[] = [];
  let failedCount = 0;

  for (const entry of pending) {
    const check = validateReportPayload(entry);
    if (!check.valid) {
      failedCount += 1;
      continue;
    }

    const { error } = await supabase.from("emergency_reports").upsert(
      {
        client_report_id: entry.fileName,
        user_id: userId,
        facility_id: entry.report.facilityId,
        facility_name: entry.report.facilityName,
        note: entry.report.note,
        latitude: entry.report.latitude,
        longitude: entry.report.longitude,
        status: "received",
      },
      { onConflict: "client_report_id" },
    );

    if (error) {
      console.warn("ResQMed sync report failed:", error.message);
      failedCount += 1;
      continue;
    }

    syncedFileNames.push(entry.fileName);

    // Trigger dispatch Edge Function secara non-blocking
    void supabase.functions
      .invoke("dispatch-emergency", {
        body: {
          clientReportId: entry.fileName,
          facilityId: entry.report.facilityId,
          facilityName: entry.report.facilityName,
          note: entry.report.note,
          latitude: entry.report.latitude,
          longitude: entry.report.longitude,
        },
      })
      .catch((dispatchError: unknown) => {
        console.warn("ResQMed dispatch invoke failed:", dispatchError);
      });
  }

  return {
    syncedFileNames,
    failedCount,
    message:
      syncedFileNames.length > 0
        ? `${syncedFileNames.length} laporan terkirim${failedCount > 0 ? `, ${failedCount} gagal.` : "."}`
        : `Gagal mengirim ${failedCount} laporan.`,
  };
}
