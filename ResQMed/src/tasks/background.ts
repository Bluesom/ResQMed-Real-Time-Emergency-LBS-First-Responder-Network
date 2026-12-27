import * as BackgroundTask from "expo-background-task";
import { Directory, File, Paths } from "expo-file-system";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

export const LOCATION_TASK_NAME = "resqmed-background-location";
export const SYNC_TASK_NAME = "resqmed-background-sync";

function getCacheDirectory(): Directory {
  const directory = new Directory(Paths.cache, "resqmed-background");
  if (!directory.exists) {
    directory.create({ idempotent: true, intermediates: true });
  }
  return directory;
}

if (Platform.OS !== "web") {
TaskManager.defineTask(
  LOCATION_TASK_NAME,
  async ({ data, error }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
    if (error) {
      console.warn("ResQMed background location failed:", error.message);
      return;
    }

    const latestLocation = data?.locations.at(-1);
    if (!latestLocation) return;

    try {
      const file = new File(getCacheDirectory(), "latest-location.json");
      file.create({ overwrite: true });
      file.write(JSON.stringify({
        latitude: latestLocation.coords.latitude,
        longitude: latestLocation.coords.longitude,
        accuracy: latestLocation.coords.accuracy,
        recordedAt: new Date(latestLocation.timestamp).toISOString(),
      }, null, 2));
    } catch (taskError) {
      console.warn("ResQMed could not persist background location:", taskError);
    }
  },
);

TaskManager.defineTask(SYNC_TASK_NAME, async () => {
  try {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
      const file = new File(getCacheDirectory(), "sync-status.json");
      file.create({ overwrite: true });
      file.write(JSON.stringify({
        status: "offline",
        reason: "Supabase configuration unavailable",
        syncedAt: new Date().toISOString(),
      }, null, 2));
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const response = await fetch(`${url}/rest/v1/facilities?select=id,name,type,address,phone,latitude,longitude`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Facility sync failed with HTTP ${response.status}`);
    }

    const facilities = await response.json();
    const file = new File(getCacheDirectory(), "facilities-cache.json");
    file.create({ overwrite: true });
    file.write(JSON.stringify(facilities, null, 2));

    const statusFile = new File(getCacheDirectory(), "sync-status.json");
    statusFile.create({ overwrite: true });
    statusFile.write(JSON.stringify({
      status: "synced",
      facilityCount: Array.isArray(facilities) ? facilities.length : 0,
      syncedAt: new Date().toISOString(),
    }, null, 2));

    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (error) {
    console.warn("ResQMed background sync failed:", error);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});
}
