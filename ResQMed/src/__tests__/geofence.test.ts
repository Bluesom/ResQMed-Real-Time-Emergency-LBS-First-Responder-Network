import { LOCAL_FACILITIES } from "../constants/emergency";
import {
  evaluateGeofences,
  findNewlyEnteredGeofences,
} from "../utils/geofence";

describe("geofence utility", () => {
  it("returns empty array when origin is null or radius is invalid", () => {
    expect(evaluateGeofences(null, LOCAL_FACILITIES, 1_500)).toEqual([]);
    expect(
      evaluateGeofences(
        { latitude: -7.9425, longitude: 112.6342 },
        LOCAL_FACILITIES,
        0,
      ),
    ).toEqual([]);
    expect(
      evaluateGeofences(
        { latitude: -7.9425, longitude: 112.6342 },
        LOCAL_FACILITIES,
        -500,
      ),
    ).toEqual([]);
  });

  it("matches facilities within radius sorted nearest first", () => {
    const matches = evaluateGeofences(
      { latitude: -7.9425, longitude: 112.6342 },
      LOCAL_FACILITIES,
      1_500,
    );
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(matches[0].facility.id).toBe("rs-1");
    expect(matches[0].distanceMeters).toBeLessThanOrEqual(
      matches[1].distanceMeters,
    );
  });

  it("detects only newly entered geofence IDs", () => {
    const matches = evaluateGeofences(
      { latitude: -7.9425, longitude: 112.6342 },
      LOCAL_FACILITIES,
      1_500,
    );
    const entered = findNewlyEnteredGeofences(["rs-2"], matches);
    expect(entered.some((m) => m.facility.id === "rs-1")).toBe(true);
    expect(entered.some((m) => m.facility.id === "rs-2")).toBe(false);
  });
});
