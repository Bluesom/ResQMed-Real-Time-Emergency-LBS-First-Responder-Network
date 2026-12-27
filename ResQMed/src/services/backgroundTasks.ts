import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { SYNC_TASK_NAME } from "../tasks/background";

export type BackgroundTaskState = {
  available: boolean;
  registered: boolean;
  status: BackgroundTask.BackgroundTaskStatus | null;
};

export async function initializeBackgroundSync(): Promise<BackgroundTaskState> {
  if (Platform.OS === "web") {
    return { available: false, registered: false, status: null };
  }

  const available = await TaskManager.isAvailableAsync();
  if (!available) {
    return { available: false, registered: false, status: null };
  }

  const status = await BackgroundTask.getStatusAsync();
  if (status === BackgroundTask.BackgroundTaskStatus.Restricted) {
    return { available: true, registered: false, status };
  }

  const registered = await TaskManager.isTaskRegisteredAsync(SYNC_TASK_NAME);
  if (!registered) {
    await BackgroundTask.registerTaskAsync(SYNC_TASK_NAME, {
      minimumInterval: 15,
    });
  }

  return {
    available: true,
    registered: await TaskManager.isTaskRegisteredAsync(SYNC_TASK_NAME),
    status,
  };
}
