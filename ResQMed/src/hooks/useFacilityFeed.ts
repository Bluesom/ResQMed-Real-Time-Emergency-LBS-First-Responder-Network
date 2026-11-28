import { useEffect, useState } from "react";
import * as Network from "expo-network";
import type { EmergencyFacility } from "../types/emergency";
import { hasRealtimeConfiguration, observeFacilities } from "../services/facilityRealtime";

export type FacilityFeedStatus = "connecting" | "live" | "offline";

export function useFacilityFeed(fallback: readonly EmergencyFacility[]) {
  const [facilities, setFacilities] = useState<readonly EmergencyFacility[]>(fallback);
  const [status, setStatus] = useState<FacilityFeedStatus>("connecting");

  useEffect(() => {
    let hasReceivedRemoteData = false;
    let isOnline: boolean | null = null;
    const applyNetworkState = (state: Network.NetworkState) => {
      isOnline = state.isConnected === true && state.isInternetReachable !== false;
      if (!isOnline) {
        setFacilities(fallback);
        setStatus("offline");
      } else if (!hasRealtimeConfiguration()) {
        setFacilities(fallback);
        setStatus("offline");
      } else {
        setStatus(hasReceivedRemoteData ? "live" : "connecting");
      }
    };
    const networkSubscription = Network.addNetworkStateListener(applyNetworkState);
    void Network.getNetworkStateAsync().then(applyNetworkState).catch(() => {
      isOnline = false;
      setFacilities(fallback);
      setStatus("offline");
    });
    const subscription = observeFacilities().subscribe((update) => {
      if (update.type === "offline") {
        setStatus("offline");
        setFacilities(fallback);
      } else {
        hasReceivedRemoteData = true;
        if (isOnline !== false) {
          setFacilities(update.facilities);
          setStatus("live");
        }
      }
    });
    return () => {
      subscription.unsubscribe();
      networkSubscription.remove();
    };
  }, [fallback]);

  return { facilities, status };
}
