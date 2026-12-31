import type { Coordinates } from "../utils/haversine";

export type EmergencyFacility = {
  id: string;
  name: string;
  type: "hospital" | "ambulance";
  address: string;
  phone: string;
  latitude: number;
  longitude: number;
  is_available?: boolean;
  updated_at?: string;
};

export type EmergencyFacilityWithDistance = EmergencyFacility &
  Coordinates & {
    distanceMeters: number;
  };

export type LocationTrackingStatus =
  | "idle"
  | "requesting_permission"
  | "denied"
  | "tracking"
  | "error";

export type MedicalProfile = {
  fullName: string;
  nik: string;
  bloodType: string;
  emergencyContact: string;
};

export type EmergencyContact = {
  id: string;
  name: string;
  phone: string;
  category: "national" | "hospital" | "personal";
  description?: string;
};

export type FacilityTypeFilter = "all" | "hospital" | "ambulance";

export type ReportSyncStatus = "pending" | "synced";

export type EmergencyReport = {
  facilityId: string;
  facilityName: string;
  note: string;
  latitude: number | null;
  longitude: number | null;
  photoUri: string | null;
  createdAt: string;
  syncStatus?: ReportSyncStatus;
};

export type EmergencyReportEntry = {
  fileName: string;
  uri: string;
  report: EmergencyReport;
};

export type GeofenceMatch = {
  facility: EmergencyFacility;
  distanceMeters: number;
  radiusMeters: number;
};

export type FeedStatus = "connecting" | "live" | "offline";
export type FeedSource = "realtime" | "cache" | "local";

export function isValidCoordinate(coord: Coordinates): boolean {
  return (
    Number.isFinite(coord.latitude) &&
    Number.isFinite(coord.longitude) &&
    coord.latitude >= -90 &&
    coord.latitude <= 90 &&
    coord.longitude >= -180 &&
    coord.longitude <= 180
  );
}

export function isEmergencyFacility(value: unknown): value is EmergencyFacility {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<EmergencyFacility>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.trim().length > 0 &&
    typeof candidate.name === "string" &&
    candidate.name.trim().length > 0 &&
    (candidate.type === "hospital" || candidate.type === "ambulance") &&
    typeof candidate.address === "string" &&
    typeof candidate.phone === "string" &&
    typeof candidate.latitude === "number" &&
    typeof candidate.longitude === "number" &&
    isValidCoordinate({
      latitude: candidate.latitude,
      longitude: candidate.longitude,
    }) &&
    (candidate.is_available === undefined ||
      typeof candidate.is_available === "boolean")
  );
}
