import { useCallback, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { readLatestBackgroundLocation } from "../services/localFiles";
import { useResQMedStore } from "../store/useResQMedStore";
import { LOCATION_TASK_NAME } from "../tasks/background";
import type { LocationTrackingStatus } from "../types/emergency";
import type { Coordinates } from "../utils/haversine";
import { openAppSettings, promptOpenSettings } from "../utils/permissions";

export type AdaptiveTrackingProfile =
  | "battery_saver"
  | "balanced"
  | "high_accuracy";

export type UseLocationTrackingOptions = {
  profile?: AdaptiveTrackingProfile;
  onLocationChange?: (coordinates: Coordinates) => void;
};

export type UseLocationTrackingResult = {
  status: LocationTrackingStatus;
  errorMessage: string | null;
  canAskAgain: boolean;
  currentLocation: Coordinates | null;
  isTracking: boolean;
  backgroundTrackingEnabled: boolean;
  requestPermissionAndStart: () => Promise<void>;
  stopTracking: () => void;
  enableBackgroundTracking: () => Promise<void>;
  disableBackgroundTracking: () => Promise<void>;
  openLocationSettings: () => Promise<void>;
};

const TRACKING_CONFIG: Record<
  AdaptiveTrackingProfile,
  {
    accuracy: Location.LocationAccuracy;
    distanceInterval: number;
  }
> = {
  battery_saver: {
    accuracy: Location.Accuracy.Low,
    distanceInterval: 50,
  },
  balanced: {
    accuracy: Location.Accuracy.Balanced,
    distanceInterval: 15,
  },
  high_accuracy: {
    accuracy: Location.Accuracy.High,
    distanceInterval: 5,
  },
};

export function useLocationTracking(
  options: UseLocationTrackingOptions = {},
): UseLocationTrackingResult {
  const { profile = "balanced", onLocationChange } = options;

  const status = useResQMedStore((state) => state.locationStatus);
  const currentLocation = useResQMedStore((state) => state.currentLocation);
  const backgroundTrackingEnabled = useResQMedStore(
    (state) => state.backgroundTrackingEnabled,
  );
  const setStatus = useResQMedStore((state) => state.setLocationStatus);
  const setCurrentLocation = useResQMedStore(
    (state) => state.setCurrentLocation,
  );
  const setBackgroundTrackingEnabled = useResQMedStore(
    (state) => state.setBackgroundTrackingEnabled,
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canAskAgain, setCanAskAgain] = useState(true);

  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const isStartingRef = useRef(false);
  const onLocationChangeRef = useRef(onLocationChange);

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  // Pulihkan koordinat terakhir dari background location cache jika belum ada lokasi aktif.
  useEffect(() => {
    let active = true;
    void readLatestBackgroundLocation().then((cached) => {
      if (!active || !cached) return;
      if (!useResQMedStore.getState().currentLocation) {
        setCurrentLocation({
          latitude: cached.latitude,
          longitude: cached.longitude,
        });
      }
    });

    if (Platform.OS !== "web") {
      void TaskManager.isAvailableAsync()
        .then(async (available) => {
          if (!available || !active) return;
          const registered =
            await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
          if (active) setBackgroundTrackingEnabled(registered);
        })
        .catch(() => {
          if (active) setBackgroundTrackingEnabled(false);
        });
    }

    return () => {
      active = false;
    };
  }, [setBackgroundTrackingEnabled, setCurrentLocation]);

  const stopTracking = useCallback((): void => {
    isStartingRef.current = false;
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
    if (Platform.OS !== "web") {
      void TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME)
        .then(async (isRegistered) => {
          if (isRegistered) {
            await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
          }
          if (isMountedRef.current) {
            setBackgroundTrackingEnabled(false);
          }
        })
        .catch((error: unknown) => {
          console.warn("ResQMed could not stop background location:", error);
        });
    }
    setStatus("idle");
  }, [setBackgroundTrackingEnabled, setStatus]);

  const openLocationSettings = useCallback(async () => {
    await openAppSettings();
  }, []);

  /**
   * Just-In-Time: hanya meminta izin lokasi foreground saat pengguna menekan tombol.
   * Izin background dipisahkan ke `enableBackgroundTracking()` agar sesuai aturan OS.
   */
  const requestPermissionAndStart = useCallback(async (): Promise<void> => {
    if (isStartingRef.current || subscriptionRef.current) return;
    isStartingRef.current = true;

    try {
      setErrorMessage(null);
      setStatus("requesting_permission");

      const permission = await Location.requestForegroundPermissionsAsync();

      if (!isMountedRef.current) {
        isStartingRef.current = false;
        return;
      }

      if (permission.status !== Location.PermissionStatus.GRANTED) {
        isStartingRef.current = false;
        setCanAskAgain(permission.canAskAgain);
        setStatus("denied");
        const message = permission.canAskAgain
          ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk menampilkan rumah sakit dan ambulans terdekat."
          : "Izin lokasi ditolak permanen. Buka Pengaturan perangkat untuk mengaktifkan akses lokasi ResQMed.";
        setErrorMessage(message);
        if (!permission.canAskAgain) {
          promptOpenSettings("Izin Lokasi Diperlukan", message);
        }
        return;
      }

      setCanAskAgain(true);
      const config = TRACKING_CONFIG[profile];

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: config.accuracy,
          distanceInterval: config.distanceInterval,
          mayShowUserSettingsDialog: true,
        },
        (location: Location.LocationObject) => {
          if (!isMountedRef.current) return;

          const coordinates: Coordinates = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          };

          setCurrentLocation(coordinates);
          setStatus("tracking");
          onLocationChangeRef.current?.(coordinates);
        },
        (reason: string) => {
          if (!isMountedRef.current) return;
          setStatus("error");
          setErrorMessage(reason || "Gagal memperbarui lokasi perangkat.");
        },
      );

      if (!isMountedRef.current) {
        subscription.remove();
        isStartingRef.current = false;
        return;
      }

      subscriptionRef.current = subscription;
      isStartingRef.current = false;
    } catch (error) {
      isStartingRef.current = false;
      if (!isMountedRef.current) return;

      setStatus("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat mengaktifkan pelacakan lokasi.",
      );
    }
  }, [profile, setCurrentLocation, setStatus]);

  /**
   * Opt-in eksplisit untuk pelacakan lokasi di latar belakang.
   */
  const enableBackgroundTracking = useCallback(async (): Promise<void> => {
    if (Platform.OS === "web") {
      setErrorMessage("Pelacakan latar belakang hanya tersedia di iOS/Android.");
      return;
    }

    try {
      setErrorMessage(null);
      const foreground = await Location.getForegroundPermissionsAsync();
      if (foreground.status !== Location.PermissionStatus.GRANTED) {
        await requestPermissionAndStart();
        const after = await Location.getForegroundPermissionsAsync();
        if (after.status !== Location.PermissionStatus.GRANTED) return;
      }

      const taskManagerAvailable = await TaskManager.isAvailableAsync();
      if (!taskManagerAvailable) {
        setErrorMessage("TaskManager latar belakang tidak tersedia di build ini.");
        return;
      }

      const bgPermission = await Location.requestBackgroundPermissionsAsync();
      if (bgPermission.status !== Location.PermissionStatus.GRANTED) {
        setCanAskAgain(bgPermission.canAskAgain);
        const message = bgPermission.canAskAgain
          ? "Izin lokasi latar belakang belum diizinkan. Pilih 'Selalu Izinkan' jika ingin pelacakan darurat tetap aktif saat layar terkunci."
          : "Izin lokasi 'Selalu' ditolak permanen. Buka Pengaturan perangkat untuk mengaktifkannya.";
        setErrorMessage(message);
        if (!bgPermission.canAskAgain) {
          promptOpenSettings("Izin Lokasi Latar Belakang", message);
        }
        return;
      }

      const isRegistered =
        await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (!isRegistered) {
        const config = TRACKING_CONFIG[profile];
        await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
          accuracy: config.accuracy,
          distanceInterval: config.distanceInterval,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: "ResQMed Siaga Darurat",
            notificationBody: "Melacak koordinat darurat di latar belakang.",
          },
        });
      }

      if (isMountedRef.current) {
        setBackgroundTrackingEnabled(true);
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal mengaktifkan pelacakan latar belakang.",
      );
    }
  }, [profile, requestPermissionAndStart, setBackgroundTrackingEnabled]);

  const disableBackgroundTracking = useCallback(async (): Promise<void> => {
    if (Platform.OS === "web") return;
    try {
      const isRegistered =
        await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
      if (isMountedRef.current) {
        setBackgroundTrackingEnabled(false);
      }
    } catch (error) {
      if (!isMountedRef.current) return;
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Gagal menghentikan pelacakan latar belakang.",
      );
    }
  }, [setBackgroundTrackingEnabled]);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
      isStartingRef.current = false;
    };
  }, []);

  return {
    status,
    errorMessage,
    canAskAgain,
    currentLocation,
    isTracking: status === "tracking",
    backgroundTrackingEnabled,
    requestPermissionAndStart,
    stopTracking,
    enableBackgroundTracking,
    disableBackgroundTracking,
    openLocationSettings,
  };
}
