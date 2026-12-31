import {
  validatePhotoUpload,
  validateReportPayload,
} from "../services/reportSync";

describe("reportSync validation", () => {
  it("accepts valid photo MIME types under 5 MB", () => {
    expect(validatePhotoUpload("image/jpeg", 1024).valid).toBe(true);
    expect(validatePhotoUpload("image/png", 5 * 1024 * 1024).valid).toBe(true);
    expect(validatePhotoUpload("image/webp", 200_000).valid).toBe(true);
  });

  it("rejects invalid photo MIME types or oversized files", () => {
    expect(validatePhotoUpload("application/pdf", 1024).valid).toBe(false);
    expect(validatePhotoUpload("image/jpeg", 6 * 1024 * 1024).valid).toBe(
      false,
    );
    expect(validatePhotoUpload("image/jpeg", 0).valid).toBe(false);
  });

  it("validates emergency report payload bounds and note length", () => {
    const validEntry = {
      fileName: "report-1.json",
      uri: "file:///doc/report-1.json",
      report: {
        facilityId: "rs-1",
        facilityName: "RSUD Saiful Anwar",
        note: "Korban sadar",
        latitude: -7.9425,
        longitude: 112.6342,
        photoUri: null,
        createdAt: "2026-12-31T06:00:00.000Z",
        syncStatus: "pending" as const,
      },
    };
    expect(validateReportPayload(validEntry).valid).toBe(true);

    expect(
      validateReportPayload({
        ...validEntry,
        report: { ...validEntry.report, latitude: 120 },
      }).valid,
    ).toBe(false);

    expect(
      validateReportPayload({
        ...validEntry,
        report: { ...validEntry.report, note: "x".repeat(1_001) },
      }).valid,
    ).toBe(false);
  });
});
