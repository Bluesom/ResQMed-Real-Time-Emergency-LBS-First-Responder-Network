import { createClient } from "@supabase/supabase-js";
import { Observable } from "rxjs";
import type { EmergencyFacility } from "../types/emergency";

export type FacilityUpdate =
  | { type: "live"; facilities: readonly EmergencyFacility[] }
  | { type: "offline" };

export function hasRealtimeConfiguration(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
}

function isFacility(value: unknown): value is EmergencyFacility {
  if (!value || typeof value !== "object") return false;
  const facility = value as Partial<EmergencyFacility>;
  return typeof facility.id === "string" && typeof facility.name === "string" &&
    (facility.type === "hospital" || facility.type === "ambulance") &&
    typeof facility.address === "string" && typeof facility.phone === "string" &&
    Number.isFinite(facility.latitude) && Number.isFinite(facility.longitude);
}

/** Reads the public facility table and listens for Supabase Postgres changes. */
export function observeFacilities(): Observable<FacilityUpdate> {
  return new Observable((subscriber) => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      subscriber.next({ type: "offline" });
      return;
    }

    try {
      const supabase = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      let stopped = false;
      let receivedSnapshot = false;
      const initialTimeout = setTimeout(() => {
        if (!stopped && !receivedSnapshot) subscriber.next({ type: "offline" });
      }, 15_000);
      const loadFacilities = async () => {
        const { data, error } = await supabase.from("facilities").select(
          "id,name,type,address,phone,latitude,longitude",
        );
        if (stopped) return;
        if (error) {
          console.warn("Supabase facilities query failed:", error.message);
          subscriber.next({ type: "offline" });
          return;
        }
        receivedSnapshot = true;
        clearTimeout(initialTimeout);
        subscriber.next({ type: "live", facilities: (data ?? []).filter(isFacility) });
      };

      const channel = supabase
        .channel("public-facilities-feed")
        .on("postgres_changes", { event: "*", schema: "public", table: "facilities" }, () => {
          void loadFacilities();
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void loadFacilities();
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            console.warn("Supabase realtime channel status:", status);
            subscriber.next({ type: "offline" });
          }
        });

      return () => {
        stopped = true;
        clearTimeout(initialTimeout);
        void supabase.removeChannel(channel);
      };
    } catch {
      subscriber.next({ type: "offline" });
      return;
    }
  });
}
