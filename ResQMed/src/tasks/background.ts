import * as BackgroundTask from "expo-background-task";
import { File } from "expo-file-system";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import {
  FACILITIES_CACHE_FILE,
  getBackgroundCacheDirectory,
  LATEST_LOCATION_FILE,
  SYNC_STATUS_FILE,
} from "../services/localFiles";
import { isEmergencyFacility, isValidCoordinate } from "../types/emergency";

export const LOCATION_TASK_NAME = "resqmed-background-location";
export const SYNC_TASK_NAME = "resqmed-background-sync";

const SYNC_TIMEOUT_MS = 10_000;

async function writeJsonCache(fileName: string, payload: unknown): Promise<void> {
  const file = new File(getBackgroundCacheDirectory(), fileName);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(payload, null, 2));
}

if (Platform.OS !== "web") {
  TaskManager.defineTask(
    LOCATION_TASK_NAME,
    async ({
      data,
      error,
    }: TaskManager.TaskManagerTaskBody<{
      locations: Location.LocationObject[];
    }>) => {
      if (error) {
        console.warn("ResQMed background location failed:", error.message);
        return;
      }

      const latestLocation = data?.locations.at(-1);
      if (!latestLocation) return;

      const coords = {
        latitude: latestLocation.coords.latitude,
        longitude: latestLocation.coords.longitude,
      };
      if (!isValidCoordinate(coords)) return;

      try {
        await writeJsonCache(LATEST_LOCATION_FILE, {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: latestLocation.coords.accuracy,
          recordedAt: new Date(latestLocation.timestamp).toISOString(),
        });
      } catch (taskError) {
        console.warn("ResQMed could not persist background location:", taskError);
      }
    },
  );

  TaskManager.defineTask(SYNC_TASK_NAME, async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SYNC_TIMEOUT_MS);

    try {
      const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
      const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

      if (!rawUrl || !anonKey) {
        await writeJsonCache(SYNC_STATUS_FILE, {
          status: "offline",
          reason: "Supabase configuration unavailable",
          syncedAt: new Date().toISOString(),
        });
        return BackgroundTask.BackgroundTaskResult.Success;
      }

      const baseUrl = rawUrl.replace(/\/+$/, "");
      if (!baseUrl.startsWith("https://")) {
        throw new Error("URL Supabase harus menggunakan HTTPS.");
      }

      const response = await fetch(
        `${baseUrl}/rest/v1/facilities?select=id,name,type,address,phone,latitude,longitude`,
        {
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        throw new Error(`Facility sync failed with HTTP ${response.status}`);
      }

      const rawFacilities: unknown = await response.json();
      const validFacilities = Array.isArray(rawFacilities)
        ? rawFacilities.filter(isEmergencyFacility)
        : [];

      await writeJsonCache(FACILITIES_CACHE_FILE, validFacilities);
      await writeJsonCache(SYNC_STATUS_FILE, {
        status: "synced",
        facilityCount: validFacilities.length,
        syncedAt: new Date().toISOString(),
      });

      return BackgroundTask.BackgroundTaskResult.Success;
    } catch (error) {
      console.warn("ResQMed background sync failed:", error);
      try {
        await writeJsonCache(SYNC_STATUS_FILE, {
          status: "error",
          reason: error instanceof Error ? error.message : "Unknown sync error",
          syncedAt: new Date().toISOString(),
        });
      } catch (statusError) {
        console.warn("ResQMed could not persist sync error status:", statusError);
      }
      return BackgroundTask.BackgroundTaskResult.Failed;
    } finally {
      clearTimeout(timeoutId);
    }
  });
}
