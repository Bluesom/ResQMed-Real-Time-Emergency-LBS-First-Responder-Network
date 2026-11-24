import { Directory, File, Paths } from "expo-file-system";

export type EmergencyReport = {
  facilityId: string;
  facilityName: string;
  note: string;
  latitude: number | null;
  longitude: number | null;
  photoUri: string | null;
  createdAt: string;
};

function getReportsDirectory(): Directory {
  const directory = new Directory(Paths.document, "emergency-reports");

  if (!directory.exists) {
    directory.create();
  }

  return directory;
}

export async function saveEmergencyReport(
  report: EmergencyReport,
): Promise<string> {
  const directory = getReportsDirectory();
  const timestamp = report.createdAt.replace(/[:.]/g, "-");
  const file = new File(directory, `report-${timestamp}.json`);

  file.create();
  await file.write(JSON.stringify(report, null, 2));

  return file.uri;
}

export function listEmergencyReports(): EmergencyReport[] {
  const directory = getReportsDirectory();

  return directory
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .filter((file) => file.extension === ".json")
    .map((file) => {
      try {
        return JSON.parse(file.textSync()) as EmergencyReport;
      } catch {
        return null;
      }
    })
    .filter((report): report is EmergencyReport => report !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveEmergencyPhoto(
  sourceUri: string,
  name: string,
): Promise<string> {
  const directory = getReportsDirectory();
  const source = new File(sourceUri);
  const destination = new File(directory, name);

  await source.copy(destination);
  return destination.uri;
}
