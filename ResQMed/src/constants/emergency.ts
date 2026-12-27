import type { EmergencyContact, EmergencyFacility } from "../types/emergency";

export const DEFAULT_GEOFENCE_RADIUS_METERS = 1_500;

export const HOSPITALS: readonly EmergencyFacility[] = [
  {
    id: "rs-1",
    name: "RSUD Saiful Anwar",
    type: "hospital",
    address: "Jl. Jaksa Agung Suprapto, Malang",
    phone: "0341-362101",
    latitude: -7.9425,
    longitude: 112.6342,
  },
  {
    id: "rs-2",
    name: "RS Universitas Brawijaya",
    type: "hospital",
    address: "Jl. Soekarno Hatta, Malang",
    phone: "0341-567811",
    latitude: -7.9297,
    longitude: 112.6324,
  },
  {
    id: "rs-3",
    name: "RSU Universitas Muhammadiyah Malang",
    type: "hospital",
    address: "Jl. Raya Tlogomas No.45, Malang",
    phone: "0341-561666",
    latitude: -7.92595,
    longitude: 112.59932,
  },
];

export const AMBULANCES: readonly EmergencyFacility[] = [
  {
    id: "amb-1",
    name: "Ambulans PMI Malang 01",
    type: "ambulance",
    address: "Posko PMI Kota Malang",
    phone: "0341-362561",
    latitude: -7.9547,
    longitude: 112.6273,
  },
  {
    id: "amb-2",
    name: "Ambulans 118 Malang",
    type: "ambulance",
    address: "Pusat Panggilan Darurat Medis",
    phone: "118",
    latitude: -7.9752,
    longitude: 112.6383,
  },
];

export const LOCAL_FACILITIES: readonly EmergencyFacility[] = [
  ...HOSPITALS,
  ...AMBULANCES,
];

/**
 * Daftar kontak darurat bawaan yang selalu tersedia 100% offline.
 */
export const BUNDLED_EMERGENCY_CONTACTS: readonly EmergencyContact[] = [
  {
    id: "nat-118",
    name: "Ambulans Darurat Medis",
    phone: "118",
    category: "national",
    description: "Layanan ambulans darurat nasional 24 jam",
  },
  {
    id: "nat-112",
    name: "Panggilan Darurat Nasional",
    phone: "112",
    category: "national",
    description: "Nomor tunggal darurat Indonesia (bebas pulsa)",
  },
  {
    id: "nat-119",
    name: "SPGDT Kemenkes RI",
    phone: "119",
    category: "national",
    description: "Sistem Penanggulangan Gawat Darurat Terpadu",
  },
  {
    id: "loc-pmi",
    name: "PMI Kota Malang",
    phone: "0341-362561",
    category: "hospital",
    description: "Unit ambulans & pertolongan pertama Malang",
  },
  {
    id: "loc-rssa",
    name: "IGD RSUD Saiful Anwar",
    phone: "0341-362101",
    category: "hospital",
    description: "Instalasi Gawat Darurat RS rujukan Malang",
  },
];
