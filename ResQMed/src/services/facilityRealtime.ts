import { createClient } from "@supabase/supabase-js";
import { Observable } from "rxjs";

import {
  isEmergencyFacility,
  type EmergencyFacility,
} from "../types/emergency";

export type FacilityUpdate =
  | { type: "live"; facilities: readonly EmergencyFacility[] }
  | { type: "offline" };

export function hasRealtimeConfiguration(): boolean {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && url.startsWith("https://") && key);
}

/**
 * Membaca tabel publik `facilities` dan mendengarkan perubahan Supabase Postgres Changes.
 */
export function observeFacilities(): Observable<FacilityUpdate> {
  return new Observable((subscriber) => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
    if (!url || !anonKey || !url.startsWith("https://")) {
      subscriber.next({ type: "offline" });
      return;
    }

    try {
      const supabase = createClient(url.replace(/\/+$/, ""), anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
      let stopped = false;
      let receivedSnapshot = false;
      const initialTimeout = setTimeout(() => {
        if (!stopped && !receivedSnapshot) {
          subscriber.next({ type: "offline" });
        }
      }, 15_000);

      const loadFacilities = async () => {
        try {
          const { data, error } = await supabase
            .from("facilities")
            .select("*");
          if (stopped) return;
          if (error) {
            console.warn("Supabase facilities query failed:", error.message);
            subscriber.next({ type: "offline" });
            return;
          }
          receivedSnapshot = true;
          clearTimeout(initialTimeout);
          const valid = (data ?? [])
            .filter(isEmergencyFacility)
            .filter((facility) => facility.is_available !== false);
          subscriber.next({ type: "live", facilities: valid });
        } catch (queryError) {
          if (stopped) return;
          console.warn("Supabase facilities fetch exception:", queryError);
          subscriber.next({ type: "offline" });
        }
      };

      const channel = supabase
        .channel("public-facilities-feed")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "facilities" },
          () => {
            void loadFacilities();
          },
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void loadFacilities();
          if (
            status === "CHANNEL_ERROR" ||
            status === "TIMED_OUT" ||
            status === "CLOSED"
          ) {
            console.warn("Supabase realtime channel status:", status);
            subscriber.next({ type: "offline" });
          }
        });

      return () => {
        stopped = true;
        clearTimeout(initialTimeout);
        void supabase.removeChannel(channel);
      };
    } catch (error) {
      console.warn("Supabase realtime initialization failed:", error);
      subscriber.next({ type: "offline" });
      return;
    }
  });
}
