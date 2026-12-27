import { create } from "zustand";

import {
  DEFAULT_GEOFENCE_RADIUS_METERS,
  LOCAL_FACILITIES,
} from "../constants/emergency";
import type {
  EmergencyContact,
  EmergencyFacility,
  EmergencyReportEntry,
  FacilityTypeFilter,
  FeedSource,
  FeedStatus,
  LocationTrackingStatus,
  ReportSyncStatus,
} from "../types/emergency";
import type { Coordinates } from "../utils/haversine";

export type ResQMedState = {
  facilities: readonly EmergencyFacility[];
  feedStatus: FeedStatus;
  feedSource: FeedSource;
  selectedFacilityId: string | null;
  currentLocation: Coordinates | null;
  locationStatus: LocationTrackingStatus;
  backgroundTrackingEnabled: boolean;
  backgroundSyncStatus: string;
  geofenceRadiusMeters: number;
  activeGeofenceIds: readonly string[];
  searchQuery: string;
  facilityTypeFilter: FacilityTypeFilter;
  personalContacts: readonly EmergencyContact[];
  reports: readonly EmergencyReportEntry[];
  setFacilities: (
    facilities: readonly EmergencyFacility[],
    source: FeedSource,
  ) => void;
  setFeedStatus: (status: FeedStatus) => void;
  selectFacility: (facilityId: string | null) => void;
  setCurrentLocation: (location: Coordinates | null) => void;
  setLocationStatus: (status: LocationTrackingStatus) => void;
  setBackgroundTrackingEnabled: (enabled: boolean) => void;
  setBackgroundSyncStatus: (message: string) => void;
  setGeofenceRadiusMeters: (radiusMeters: number) => void;
  setActiveGeofenceIds: (ids: readonly string[]) => void;
  setSearchQuery: (query: string) => void;
  setFacilityTypeFilter: (filter: FacilityTypeFilter) => void;
  setPersonalContacts: (contacts: readonly EmergencyContact[]) => void;
  addPersonalContact: (contact: EmergencyContact) => void;
  removePersonalContact: (contactId: string) => void;
  setReports: (entries: readonly EmergencyReportEntry[]) => void;
  addReport: (entry: EmergencyReportEntry) => void;
  removeReport: (fileName: string) => void;
  updateReportSyncStatus: (
    fileName: string,
    syncStatus: ReportSyncStatus,
  ) => void;
};

/**
 * Single Source of Truth berbasis Zustand (Unidirectional Data Flow / UDF).
 * Semua pembaruan state bersifat immutable tanpa mutasi in-place.
 */
export const useResQMedStore = create<ResQMedState>((set) => ({
  facilities: LOCAL_FACILITIES,
  feedStatus: "connecting",
  feedSource: "local",
  selectedFacilityId: null,
  currentLocation: null,
  locationStatus: "idle",
  backgroundTrackingEnabled: false,
  backgroundSyncStatus: "Menyiapkan sinkronisasi latar belakang…",
  geofenceRadiusMeters: DEFAULT_GEOFENCE_RADIUS_METERS,
  activeGeofenceIds: [],
  searchQuery: "",
  facilityTypeFilter: "all",
  personalContacts: [],
  reports: [],

  setFacilities: (facilities, feedSource) => set({ facilities, feedSource }),
  setFeedStatus: (feedStatus) => set({ feedStatus }),
  selectFacility: (selectedFacilityId) => set({ selectedFacilityId }),
  setCurrentLocation: (currentLocation) => set({ currentLocation }),
  setLocationStatus: (locationStatus) => set({ locationStatus }),
  setBackgroundTrackingEnabled: (backgroundTrackingEnabled) =>
    set({ backgroundTrackingEnabled }),
  setBackgroundSyncStatus: (backgroundSyncStatus) =>
    set({ backgroundSyncStatus }),
  setGeofenceRadiusMeters: (geofenceRadiusMeters) =>
    set({
      geofenceRadiusMeters:
        Number.isFinite(geofenceRadiusMeters) && geofenceRadiusMeters > 0
          ? geofenceRadiusMeters
          : DEFAULT_GEOFENCE_RADIUS_METERS,
    }),
  setActiveGeofenceIds: (activeGeofenceIds) => set({ activeGeofenceIds }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFacilityTypeFilter: (facilityTypeFilter) => set({ facilityTypeFilter }),
  setPersonalContacts: (personalContacts) => set({ personalContacts }),
  addPersonalContact: (contact) =>
    set((state) => ({
      personalContacts: [...state.personalContacts, contact],
    })),
  removePersonalContact: (contactId) =>
    set((state) => ({
      personalContacts: state.personalContacts.filter(
        (item) => item.id !== contactId,
      ),
    })),
  setReports: (reports) => set({ reports }),
  addReport: (entry) =>
    set((state) => ({
      reports: [entry, ...state.reports].sort((a, b) =>
        b.report.createdAt.localeCompare(a.report.createdAt),
      ),
    })),
  removeReport: (fileName) =>
    set((state) => ({
      reports: state.reports.filter((item) => item.fileName !== fileName),
    })),
  updateReportSyncStatus: (fileName, syncStatus) =>
    set((state) => ({
      reports: state.reports.map((item) =>
        item.fileName === fileName
          ? { ...item, report: { ...item.report, syncStatus } }
          : item,
      ),
    })),
}));
