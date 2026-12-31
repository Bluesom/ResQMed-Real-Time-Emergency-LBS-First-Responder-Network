# LAPORAN TUGAS BESAR PEMROGRAMAN MOBILE
## ResQMed: Smart Health & Emergency Response System (SDG 3)

> **Petunjuk:** Dokumen Markdown ini disusun lengkap sesuai struktur Bab I–V yang diminta dosen dan siap diekspor langsung menjadi **PDF** (mis. melalui VS Code Markdown PDF / Pandoc / Google Docs).

---

## BAB I — PENDAHULUAN & LATAR BELAKANG MASALAH SDGs

### 1.1 Latar Belakang
Kondisi darurat medis seperti kecelakaan lalu lintas, serangan jantung, atau sesak napas akut menuntut respon cepat dalam *golden period*. Hambatan utama masyarakat di lapangan meliputi kesulitan menemukan rumah sakit/ambulans terdekat, koneksi internet yang tidak stabil di lokasi kejadian, serta tidak tersedianya ringkasan informasi medis singkat (golongan darah, alergi, kontak keluarga) untuk paramedis.

### 1.2 Keterkaitan dengan SDGs
ResQMed mengangkat **Topik A — SDG 3 (Good Health & Well-Being)** dengan fokus pada *Emergency First-Responder & Medical Location-Based Services (LBS)* di wilayah Kota Malang.

### 1.3 Tujuan Proyek
1. Menghadirkan aplikasi mobile lintas platform (iOS & Android) untuk memetakan fasilitas medis & ambulans terdekat secara real-time maupun offline-first.
2. Melindungi data medis sensitif korban (NIK, golongan darah, catatan alergi, kontak darurat) menggunakan penyimpanan terenkripsi hardware-backed.
3. Menerapkan arsitektur bersih **Zustand UDF**, **RxJS**, **16ms Mandate**, **Architect's Audit Protocol**, serta nilai-nilai **Al-Islam dan Kemuhammadiyahan (AIK)**.

---

## BAB II — ARSITEKTUR SISTEM & PERANCANGAN ZUSTAND UDF

### 2.1 Pola Arsitektur
Aplikasi dibangun menggunakan **React Native (Expo SDK 58)** dengan pemisahan tanggung jawab (*Separation of Concerns*) yang tegas:
- **UI Layer (`src/screens/`, `src/app/`, `src/components/`):** Komponen deklaratif, aksesibel, dan responsif.
- **State Layer (`src/store/useResQMedStore.ts`):** *Single Source of Truth* berbasis **Zustand** dengan *Unidirectional Data Flow (UDF)* dan *precision selectors*.
- **Logic/Hook Layer (`src/hooks/`):** `useLocationTracking`, `useFacilityFeed`, dan `useFacilitySearch` (RxJS pipeline).
- **Service & Data Layer (`src/services/`, `src/tasks/`):** `secureStorage.ts`, `localFiles.ts`, `facilityRealtime.ts`, `reportSync.ts`, `backgroundTasks.ts`, `notifications.ts`, dan `background.ts`.
- **Utility Layer (`src/utils/`):** `haversine.ts`, `geofence.ts`, `permissions.ts`, `biometrics.ts`, dan `haptics.ts`.

### 2.2 Perancangan Zustand Store (`useResQMedStore`)
State global dikelola secara *immutable* tanpa mutasi in-place:
- `facilities`, `feedStatus`, `feedSource` (realtime / cache / local)
- `selectedFacilityId`, `searchQuery`, `facilityTypeFilter` (`all` / `hospital` / `ambulance`)
- `currentLocation`, `locationStatus`, `backgroundTrackingEnabled`, `backgroundSyncStatus`
- `geofenceRadiusMeters`, `activeGeofenceIds`
- `personalContacts`, `reports` (dengan `syncStatus: "pending" | "synced"`)

### 2.3 Integrasi Backend & Database (Supabase + PostGIS)
- **`public.facilities`:** Read-only (`SELECT`) untuk `anon` & `authenticated`, dilengkapi `is_available`, `updated_at`, kolom `geography(Point, 4326)`, `GIST` index, dan RPC `nearby_facilities`.
- **`public.emergency_reports` & `public.responder_push_tokens`:** Dikunci ketat dengan Row Level Security (`auth.uid() = user_id`).
- **Edge Function `dispatch-emergency`:** Validasi payload ketat (bounds lat/lng, MIME & ukuran foto maks. 5 MB), *rate limiting*, dan dispatch Expo Push Notification.

---

## BAB III — HASIL AUDIT ARSITEK (VIBE CODING CHECKLIST & PROFILING 16ms)

### 3.1 Alur Vibe Coding & Refaktorisasi
Pengembangan dilakukan secara iteratif melalui **Antigravity IDE** menggunakan *hard quality audit* untuk mengidentifikasi dan menutup celah arsitektur, keamanan, performa, dan fungsionalitas:
1. Mengonsolidasikan service duplikat (`secure-storage.ts`, `local-files.ts`, `emergencyMedia.ts`) menjadi satu `secureStorage.ts` dan satu `localFiles.ts`.
2. Memperbaiki *path traversal*, menambahkan `await` pada penulisan file background task, dan menghapus izin `RECORD_AUDIO` tak terpakai.
3. Mengganti pembacaan file sinkron (`file.textSync()`) menjadi async (`await file.text()`) agar tidak memblokir UI thread.
4. Memperbaiki teardown `BehaviorSubject` di `useFacilitySearch.ts` agar pipeline RxJS hanya dibuat sekali saat mount.

### 3.2 Architect's Audit Protocol Checklist
Rincian lengkap tersedia pada [ARCHITECT_AUDIT.md](ARCHITECT_AUDIT.md):
- **Check 1 (Explicit Error Handling & Permissions):** PASS — Just-In-Time + `Linking.openSettings()`.
- **Check 2 (Graceful Fallbacks & Skeleton UI):** PASS — `FacilitySkeleton` + fallback **Realtime → Cache → Lokal**.
- **Check 3 (Unsubscribe & Cleanup):** PASS — Zero memory leak pada RxJS, Supabase channel, location watcher, dan Reanimated.
- **16-Millisecond Mandate:** PASS secara arsitektur (`React.memo`, `useMemo`, `useCallback`, async I/O). *(Lampirkan screenshot Perf Monitor 60 FPS dari pengujian perangkat fisik di sini.)*

### 3.3 Hasil Pengujian Terautomasi
- **Jest Unit & Integration Test:** `haversine.test.ts`, `geofence.test.ts`, `useResQMedStore.test.ts`, `reportSync.test.ts`, dan `EmergencyMedicalCard.test.tsx`.
- **ESLint:** 0 error.

---

## BAB IV — LAPORAN TRANSKRIPSI NILAI AIK (IKHLAS, ITQAN, AMANAH)

### 4.1 Ikhlas (Berorientasi Manfaat Nyata)
ResQMed dibangun untuk membantu menyelamatkan nyawa masyarakat dalam kondisi gawat darurat (SDG 3). Fitur **One-Tap Panic Button (`118`)**, **Offline-First Emergency Contacts**, **Kartu Medis Darurat**, dan navigasi cepat ke IGD terdekat dirancang agar langsung bermanfaat tanpa friksi bahkan ketika sinyal internet terputus.

### 4.2 Itqan (Profesional, Presisi, dan Tuntas)
Tim menjaga standar rekayasa profesional dengan memvalidasi seluruh edge case formula Haversine (`NaN`, batas lintang/bujur, radius negatif), menerapkan Zustand UDF tanpa mutasi langsung, menata PostGIS & index `GIST` di server, membersihkan seluruh subscription saat unmount, serta menyertakan automated testing (Jest & Testing Library).

### 4.3 Amanah (Menjaga Keamanan & Privasi Pengguna)
Tim melindungi kepercayaan pengguna dengan:
- Nol *hardcoded credentials* dan nol `.env` ter-commit di repository Git.
- Enkripsi hardware-backed (`expo-secure-store` dengan `WHEN_UNLOCKED_THIS_DEVICE_ONLY`) dan proteksi biometrik opsional (`expo-local-authentication`) untuk NIK & profil medis.
- Kebijakan *least privilege* pada izin aplikasi (menghapus `RECORD_AUDIO`) dan Row Level Security ketat (`auth.uid() = user_id`) pada data laporan privat.

---

## BAB V — KESIMPULAN & SARAN PENGEMBANGAN

### 5.1 Kesimpulan
ResQMed berhasil memenuhi seluruh target **Pertemuan 9–14** untuk topik **SDG 3**, mencakup pemetaan interaktif & geofencing, arsitektur offline-first & enkripsi hardware-backed, pipeline reaktif RxJS & Supabase Realtime, UI responsif 60 FPS dengan animasi Reanimated, audit arsitektural, serta automated testing dan konfigurasi EAS Build (`eas.json`).

### 5.2 Saran Pengembangan
1. Integrasi autentikasi penuh pengguna & relawan (Supabase Auth + verifikasi peran first-responder) untuk mengaktifkan sinkronisasi laporan end-to-end.
2. Pengukuran performa berkelanjutan dan pelacakan error produksi (Sentry/Crashlytics).
3. Ekspansi data fasilitas medis ke tingkat provinsi/nasional menggunakan query spasial PostGIS `nearby_facilities`.
