# ResQMed — Smart Health & Emergency Response System (SDG 3)

Aplikasi tanggap darurat medis berbasis **Location-Based Services (LBS)** yang menghubungkan masyarakat dalam kondisi darurat dengan rumah sakit dan unit ambulans terdekat secara real-time maupun offline-first.

---

## Fitur Utama

- **Peta Interaktif & LBS (M1):** Apple Maps di iOS (`react-native-maps`), `expo-location` dengan `distanceInterval` adaptif (`50 m / 15 m / 5 m`), formula **Haversine** tervalidasi, serta **Geofencing** (`1 / 1.5 / 3 km`) dengan lingkaran visual & notifikasi lokal (`expo-notifications`).
- **One-Tap Panic Button & Navigasi Cepat:** Panggilan darurat `tel:118`, berbagi koordinat GPS (`Share.share`), *haptics feedback* (`expo-haptics`), dan handoff navigasi rute (**Arahkan di Maps**).
- **Offline-First & Keamanan (M2):** Penyimpanan profil medis/NIK terenkripsi hardware (`expo-secure-store` dengan `WHEN_UNLOCKED_THIS_DEVICE_ONLY`), proteksi biometrik opsional (`expo-local-authentication`), **Kartu Medis Darurat** kontras tinggi, **Offline-First Emergency Contacts** (`118`, `112`, `119`, PMI, IGD RSSA + kontak pribadi), dan Scoped Storage (`expo-file-system` `documentDirectory`) dengan sanitasi *path traversal*.
- **Real-Time & Background Pipeline (M3):** Pencarian reaktif **RxJS** (`debounceTime(250)`, `distinctUntilChanged`, `switchMap`), sinkronisasi real-time **Supabase Postgres Changes** dengan status operasional (`is_available`), filter tipe fasilitas (`Semua / Rumah Sakit / Ambulans`), antrean sinkronisasi laporan offline (`syncStatus`), dan fallback berjenjang **Realtime → Cache Lokal → Data Bawaan**.
- **UI Responsif & Performa (M4):** Tata letak Flexbox + `useWindowDimensions` (portrait/landscape), **Bottom Sheet** *collapsible*, **Dark Mode** penuh, animasi `react-native-reanimated` (`useReducedMotion`), `KeyboardAvoidingView`, `SafeAreaView`, `FacilitySkeleton`, dan modal onboarding izin 1 layar.

---

## Arsitektur Sistem (Zustand UDF)

```text
src/
├── app/                     # Rute Expo Router (_layout, (tabs), emergency-detail, privacy-storage)
├── components/              # Komponen UI deklaratif (EmergencyMap, PanicButton, EmergencyMedicalCard, ActionButton, FacilitySkeleton, PermissionOnboardingModal)
├── constants/               # Data fasilitas bawaan Malang & kontak darurat offline
├── hooks/                   # Custom hooks (useLocationTracking, useFacilityFeed, useFacilitySearch)
├── screens/                 # HomeScreen.tsx
├── services/                # secureStorage.ts, localFiles.ts, facilityRealtime.ts, reportSync.ts, backgroundTasks.ts, notifications.ts
├── store/                   # useResQMedStore.ts (Single Source of Truth Zustand UDF)
├── tasks/                   # background.ts (TaskManager location & sync tasks)
├── types/                   # emergency.ts (TypeScript strict types & validators)
├── utils/                   # haversine.ts, geofence.ts, permissions.ts, biometrics.ts, haptics.ts
└── __tests__/               # Unit & UI Integration tests (Jest)
```

---

## Instalasi & Menjalankan Proyek

1. **Install dependencies:**
   ```bash
   cd ResQMed
   npm install
   ```
2. **Siapkan environment variable:**
   Salin `.env.example` menjadi `.env` lalu isi:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-or-anon-key
   ```
   *(Testing iOS menggunakan Apple Maps bawaan sehingga **tidak memerlukan** `GOOGLE_MAPS_ANDROID_API_KEY`. Konfigurasi Android Google Maps API key cukup ditambahkan nanti saat build standalone APK Android via EAS Secrets.)*
3. **Setup Database Supabase:**
   Jalankan `supabase/migrations/001_resqmed_schema.sql` dan `supabase/seed.sql` di **Supabase SQL Editor**.
4. **Jalankan aplikasi:**
   ```bash
   npx expo start --clear
   ```

---

## Pengujian & Kualitas Kode

```bash
npm test          # Menjalankan Jest unit & UI integration tests
npx expo lint     # Static analysis ESLint
```

---

## Pembagian Peran Anggota Kelompok

| Peran | Tanggung Jawab Utama |
| --- | --- |
| **Anggota 1 — Lead System Architect & Security Engineer** | Arsitektur Zustand UDF, `expo-secure-store`, biometrik, Architect's Audit Protocol, `eas.json`. |
| **Anggota 2 — Lead Frontend & Performance Specialist** | UI deklaratif, Dark Mode, bottom sheet, 16ms Mandate (`React.memo`/`useMemo`/`useCallback`), Reanimated, aksesibilitas. |
| **Anggota 3 — Lead Hardware & Spatial/Network Engineer** | `react-native-maps`, `expo-location`, Haversine & geofencing, Scoped Storage (`expo-file-system`), RxJS & Supabase Realtime/background sync. |

---

## Dokumentasi Pendukung

- [Architect's Audit Protocol & AIK Checklist](docs/ARCHITECT_AUDIT.md)
- [Laporan Tugas Besar (Bab I – V)](docs/LAPORAN_TUGAS_BESAR.md)
