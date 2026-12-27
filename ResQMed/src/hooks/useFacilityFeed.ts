import { useEffect } from "react";
import * as Network from "expo-network";

import {
  hasRealtimeConfiguration,
  observeFacilities,
} from "../services/facilityRealtime";
import {
  readCachedFacilities,
  saveCachedFacilities,
} from "../services/localFiles";
import { useResQMedStore } from "../store/useResQMedStore";
import type { EmergencyFacility } from "../types/emergency";

/**
 * Mengelola feed fasilitas dengan urutan fallback:
 * Realtime (Supabase) -> Cache Background/Lokal (expo-file-system) -> Bundled Local.
 * Menyimpan hasil langsung ke Zustand store sebagai Single Source of Truth.
 */
export function useFacilityFeed(fallback: readonly EmergencyFacility[]) {
  const facilities = useResQMedStore((state) => state.facilities);
  const status = useResQMedStore((state) => state.feedStatus);
  const source = useResQMedStore((state) => state.feedSource);
  const setFacilities = useResQMedStore((state) => state.setFacilities);
  const setFeedStatus = useResQMedStore((state) => state.setFeedStatus);

  useEffect(() => {
    let active = true;
    let hasReceivedRemoteData = false;
    let cachedFacilities: readonly EmergencyFacility[] | null = null;
    let isOnline: boolean | null = null;

    const applyFallback = () => {
      if (!active) return;
      if (cachedFacilities && cachedFacilities.length > 0) {
        setFacilities(cachedFacilities, "cache");
      } else {
        setFacilities(fallback, "local");
      }
      setFeedStatus("offline");
    };

    const applyNetworkState = (state: Network.NetworkState) => {
      if (!active) return;
      isOnline =
        state.isConnected === true && state.isInternetReachable !== false;
      if (!isOnline || !hasRealtimeConfiguration()) {
        applyFallback();
      } else {
        setFeedStatus(hasReceivedRemoteData ? "live" : "connecting");
      }
    };

    void readCachedFacilities().then((cached) => {
      if (!active) return;
      cachedFacilities = cached;
      if (cached && cached.length > 0 && !hasReceivedRemoteData) {
        setFacilities(cached, "cache");
      }
    });

    if (!hasRealtimeConfiguration()) {
      applyFallback();
      return () => {
        active = false;
      };
    }

    const networkSubscription =
      Network.addNetworkStateListener(applyNetworkState);
    void Network.getNetworkStateAsync()
      .then(applyNetworkState)
      .catch(() => {
        isOnline = false;
        applyFallback();
      });

    const subscription = observeFacilities().subscribe((update) => {
      if (!active) return;
      if (update.type === "offline") {
        applyFallback();
      } else {
        hasReceivedRemoteData = true;
        cachedFacilities = update.facilities;
        void saveCachedFacilities(update.facilities).catch((error: unknown) => {
          console.warn("ResQMed failed to cache facilities:", error);
        });
        if (isOnline !== false) {
          setFacilities(update.facilities, "realtime");
          setFeedStatus("live");
        }
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
      networkSubscription.remove();
    };
  }, [fallback, setFacilities, setFeedStatus]);

  return { facilities, status, source };
}
