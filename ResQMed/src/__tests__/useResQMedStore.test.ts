import { LOCAL_FACILITIES } from "../constants/emergency";
import { useResQMedStore } from "../store/useResQMedStore";

describe("useResQMedStore (Zustand UDF)", () => {
  beforeEach(() => {
    useResQMedStore.setState({
      facilities: LOCAL_FACILITIES,
      feedStatus: "connecting",
      feedSource: "local",
      selectedFacilityId: null,
      currentLocation: null,
      locationStatus: "idle",
      backgroundTrackingEnabled: false,
      geofenceRadiusMeters: 1_500,
      activeGeofenceIds: [],
      searchQuery: "",
      facilityTypeFilter: "all",
      personalContacts: [],
      reports: [],
    });
  });

  it("updates facility filter and search query cleanly", () => {
    useResQMedStore.getState().setFacilityTypeFilter("hospital");
    useResQMedStore.getState().setSearchQuery("Saiful");
    const state = useResQMedStore.getState();
    expect(state.facilityTypeFilter).toBe("hospital");
    expect(state.searchQuery).toBe("Saiful");
  });

  it("adds, updates sync status, and removes offline reports immutably", () => {
    const entry = {
      fileName: "report-1.json",
      uri: "file:///doc/report-1.json",
      report: {
        facilityId: "rs-1",
        facilityName: "RSUD Saiful Anwar",
        note: "Test darurat",
        latitude: -7.9425,
        longitude: 112.6342,
        photoUri: null,
        createdAt: "2026-12-27T10:00:00.000Z",
        syncStatus: "pending" as const,
      },
    };
    useResQMedStore.getState().addReport(entry);
    expect(useResQMedStore.getState().reports).toHaveLength(1);

    useResQMedStore.getState().updateReportSyncStatus("report-1.json", "synced");
    expect(useResQMedStore.getState().reports[0].report.syncStatus).toBe(
      "synced",
    );

    useResQMedStore.getState().removeReport("report-1.json");
    expect(useResQMedStore.getState().reports).toHaveLength(0);
  });

  it("falls back to default radius when invalid geofence radius is provided", () => {
    useResQMedStore.getState().setGeofenceRadiusMeters(-10);
    expect(useResQMedStore.getState().geofenceRadiusMeters).toBe(1_500);
  });
});
