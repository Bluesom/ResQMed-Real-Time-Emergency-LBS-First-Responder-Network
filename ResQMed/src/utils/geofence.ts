import { DEFAULT_GEOFENCE_RADIUS_METERS } from "../constants/emergency";
import type { EmergencyFacility, GeofenceMatch } from "../types/emergency";
import { haversineDistanceMeters, type Coordinates } from "./haversine";

/**
 * Mengevaluasi fasilitas mana saja yang berada di dalam radius geofence
 * dari lokasi pengguna. Mengembalikan daftar terurut dari yang terdekat.
 */
export function evaluateGeofences(
  origin: Coordinates | null,
  facilities: readonly EmergencyFacility[],
  radiusMeters: number = DEFAULT_GEOFENCE_RADIUS_METERS,
): GeofenceMatch[] {
  if (!origin || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    return [];
  }

  const matches: GeofenceMatch[] = [];

  for (const facility of facilities) {
    const distanceMeters = haversineDistanceMeters(origin, facility);
    if (!Number.isFinite(distanceMeters)) continue;

    if (distanceMeters <= radiusMeters) {
      matches.push({
        facility,
        distanceMeters,
        radiusMeters,
      });
    }
  }

  return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/**
 * Mendeteksi ID fasilitas yang baru dimasuki pengguna dibandingkan evaluasi sebelumnya.
 */
export function findNewlyEnteredGeofences(
  previousActiveIds: readonly string[],
  currentMatches: readonly GeofenceMatch[],
): GeofenceMatch[] {
  const prevSet = new Set(previousActiveIds);
  return currentMatches.filter((match) => !prevSet.has(match.facility.id));
}
