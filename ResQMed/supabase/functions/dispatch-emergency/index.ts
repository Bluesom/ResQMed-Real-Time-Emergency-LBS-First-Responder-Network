// Supabase Edge Function: dispatch-emergency
// Deploy: supabase functions deploy dispatch-emergency
// Validasi payload ketat + rate limiting + dispatch Expo Push Notification ke relawan.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MAX_NOTE_LENGTH = 1000;
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Rate limit sederhana per instance Edge Function (5 request / menit / key).
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 5;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter(
    (ts) => now - ts < RATE_WINDOW_MS,
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return false;
}

type DispatchPayload = {
  clientReportId: string;
  facilityId: string;
  facilityName: string;
  note?: string;
  latitude?: number | null;
  longitude?: number | null;
  photoMimeType?: string | null;
  photoSizeBytes?: number | null;
};

function validatePayload(body: unknown): {
  data?: DispatchPayload;
  error?: string;
} {
  if (!body || typeof body !== "object") {
    return { error: "Payload harus berupa objek JSON." };
  }

  const input = body as Record<string, unknown>;
  const clientReportId =
    typeof input.clientReportId === "string" ? input.clientReportId.trim() : "";
  const facilityId =
    typeof input.facilityId === "string" ? input.facilityId.trim() : "";
  const facilityName =
    typeof input.facilityName === "string" ? input.facilityName.trim() : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";

  if (!clientReportId || clientReportId.length > 128) {
    return { error: "clientReportId wajib diisi (maks 128 karakter)." };
  }
  if (!facilityId || !facilityName) {
    return { error: "facilityId dan facilityName wajib diisi." };
  }
  if (note.length > MAX_NOTE_LENGTH) {
    return { error: `Catatan maksimal ${MAX_NOTE_LENGTH} karakter.` };
  }

  const lat = input.latitude;
  const lng = input.longitude;
  if (lat !== null && lat !== undefined) {
    if (typeof lat !== "number" || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      return { error: "latitude tidak valid (-90 s.d. 90)." };
    }
  }
  if (lng !== null && lng !== undefined) {
    if (typeof lng !== "number" || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { error: "longitude tidak valid (-180 s.d. 180)." };
    }
  }

  if (input.photoMimeType !== null && input.photoMimeType !== undefined) {
    if (
      typeof input.photoMimeType !== "string" ||
      !ALLOWED_MIME_TYPES.has(input.photoMimeType)
    ) {
      return {
        error: "Format foto tidak diizinkan. Gunakan JPEG, PNG, atau WebP.",
      };
    }
  }

  if (input.photoSizeBytes !== null && input.photoSizeBytes !== undefined) {
    if (
      typeof input.photoSizeBytes !== "number" ||
      input.photoSizeBytes <= 0 ||
      input.photoSizeBytes > MAX_PHOTO_SIZE_BYTES
    ) {
      return { error: "Ukuran foto melebihi batas maksimal 5 MB." };
    }
  }

  return {
    data: {
      clientReportId,
      facilityId,
      facilityName,
      note,
      latitude: (lat as number | null | undefined) ?? null,
      longitude: (lng as number | null | undefined) ?? null,
      photoMimeType: (input.photoMimeType as string | null | undefined) ?? null,
      photoSizeBytes: (input.photoSizeBytes as number | null | undefined) ?? null,
    },
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  const clientKey =
    req.headers.get("authorization") ??
    req.headers.get("x-forwarded-for") ??
    "anonymous";
  if (isRateLimited(clientKey)) {
    return new Response(
      JSON.stringify({ error: "Terlalu banyak permintaan. Coba 1 menit lagi." }),
      {
        status: 429,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }

  try {
    const rawBody = await req.json();
    const { data, error } = validatePayload(rawBody);
    if (error || !data) {
      return new Response(JSON.stringify({ error: error ?? "Invalid payload" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) {
      return new Response(
        JSON.stringify({ error: "Server configuration missing." }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        },
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const { data: tokens, error: tokenError } = await supabase
      .from("responder_push_tokens")
      .select("expo_push_token")
      .eq("is_active", true);

    if (tokenError) {
      console.error("Failed to fetch push tokens:", tokenError.message);
    }

    const messages = (tokens ?? []).map((row) => ({
      to: row.expo_push_token,
      sound: "default",
      title: `DARURAT: ${data.facilityName}`,
      body: data.note || "Laporan darurat baru membutuhkan respon segera.",
      data: {
        clientReportId: data.clientReportId,
        facilityId: data.facilityId,
        latitude: data.latitude,
        longitude: data.longitude,
      },
    }));

    if (messages.length > 0) {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(messages),
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        notifiedCount: messages.length,
        clientReportId: data.clientReportId,
      }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    console.error("dispatch-emergency error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      },
    );
  }
});
