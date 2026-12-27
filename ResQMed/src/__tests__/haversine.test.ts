import {
  findNearestLocation,
  formatDistance,
  haversineDistanceMeters,
} from "../utils/haversine";

describe("haversine utility", () => {
  it("returns 0 for identical coordinates", () => {
    const coord = { latitude: -7.9666, longitude: 112.6326 };
    expect(haversineDistanceMeters(coord, coord)).toBe(0);
  });

  it("computes accurate Malang to RSUD Saiful Anwar distance", () => {
    const origin = { latitude: -7.9666, longitude: 112.6326 };
    const rssa = { latitude: -7.9425, longitude: 112.6342 };
    const dist = haversineDistanceMeters(origin, rssa);
    expect(dist).toBeGreaterThan(2_600);
    expect(dist).toBeLessThan(2_750);
  });

  it("handles antimeridian crossing accurately", () => {
    const dist = haversineDistanceMeters(
      { latitude: 0, longitude: 179.9 },
      { latitude: 0, longitude: -179.9 },
    );
    expect(Math.round(dist)).toBe(22_239);
  });

  it("returns NaN for invalid coordinates and non-positive earth radius", () => {
    expect(
      haversineDistanceMeters(
        { latitude: Number.NaN, longitude: 112.6 },
        { latitude: -7.9, longitude: 112.6 },
      ),
    ).toBeNaN();
    expect(
      haversineDistanceMeters(
        { latitude: 91, longitude: 0 },
        { latitude: 0, longitude: 0 },
      ),
    ).toBeNaN();
    expect(
      haversineDistanceMeters(
        { latitude: 0, longitude: 0 },
        { latitude: 1, longitude: 0 },
        { earthRadiusMeters: -100 },
      ),
    ).toBeNaN();
    expect(
      haversineDistanceMeters(
        { latitude: 0, longitude: 0 },
        { latitude: 1, longitude: 0 },
        { earthRadiusMeters: 0 },
      ),
    ).toBeNaN();
  });

  it("formats meters and kilometers cleanly", () => {
    expect(formatDistance(450)).toBe("450 m");
    expect(formatDistance(1_184)).toBe("1.2 km");
    expect(formatDistance(-10)).toBe("Jarak tidak tersedia");
    expect(formatDistance(Number.NaN)).toBe("Jarak tidak tersedia");
  });

  it("finds nearest valid location and ignores empty arrays", () => {
    const origin = { latitude: -7.9425, longitude: 112.6342 };
    expect(findNearestLocation(origin, [])).toBeNull();
    const nearest = findNearestLocation(origin, [
      { id: "far", latitude: -7.9752, longitude: 112.6383 },
      { id: "near", latitude: -7.9426, longitude: 112.6342 },
    ]);
    expect(nearest?.id).toBe("near");
  });
});
