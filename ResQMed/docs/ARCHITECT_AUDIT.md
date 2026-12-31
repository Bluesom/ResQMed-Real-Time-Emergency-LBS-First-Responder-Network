# Architect's Audit Protocol & Refleksi AIK — ResQMed (SDG 3)

Dokumen ini menjadi bukti pelaksanaan **Milestone 5 (Pertemuan 13)** serta referensi **Bab III & Bab IV** Laporan Tugas Besar Pemrograman Mobile.

---

## 1. Architect's Audit Protocol

| Check | Status | Bukti Implementasi Aktual di Repo |
| --- | :---: | --- |
| **Check 1: Explicit Error Handling & Permissions** | **PASS** | Tidak ada silent `catch {}` yang menelan error pada `facilityRealtime.ts`, `privacy-storage.tsx`, maupun `background.ts`. Semua `file.write(...)` menggunakan `await`. Izin kamera & lokasi berbasis **Just-In-Time** dengan deteksi `canAskAgain === false` → `Linking.openSettings()`. Izin `RECORD_AUDIO` tak terpakai telah dihapus dari `app.json`. |
| **Check 2: Graceful Fallbacks & Skeleton UI** | **PASS** | `FacilitySkeleton.tsx` menghormati `useReducedMotion()`. Urutan fallback data fasilitas: **Supabase Realtime → Cache Background (`facilities-cache.json`) → Data Lokal Bawaan (`LOCAL_FACILITIES`)**. Fallback web tersedia di `EmergencyMap.web.tsx`. |
| **Check 3: Unsubscribe & Cleanup (Zero Memory Leak)** | **PASS** | `useFacilitySearch.ts` membersihkan `subscription.unsubscribe()` dan `subject.complete()` saat unmount. `useFacilityFeed.ts` membersihkan Supabase channel & network listener. `useLocationTracking.ts` menghentikan `watchPositionAsync` saat unmount. `FacilitySkeleton.tsx` memanggil `cancelAnimation()`. |
| **16-Millisecond Mandate (60 FPS)** | **PASS** | `React.memo` diterapkan pada `EmergencyMap`, `FacilityMarker`, `ActionButton`, `FacilitySkeleton`, `PanicButton`, `EmergencyMedicalCard`, dan `PermissionOnboardingModal`. `useMemo`/`useCallback` mencegah re-render & re-sort berlebih. Pembacaan laporan offline dipindahkan ke async `file.text()` (bebas blocking `textSync()`). |

---

## 2. Security & Secrets Red-Team Check

- **Hardcoded Credentials Scan:** **0 temuan** (`service_role`, `PRIVATE KEY`, `AIza`, hardcoded JWT, atau `.env` yang ter-commit).
- **Hardware-Backed Encryption:** Seluruh data sensitif (profil medis, NIK, catatan alergi, kontak darurat pribadi, status onboarding) disimpan di `expo-secure-store` dengan `keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- **Android Backup Exposure:** `configureAndroidBackup: false` diterapkan pada plugin `expo-secure-store`.
- **Scoped Storage Safety:** `localFiles.ts` menerapkan sanitasi nama berkas (mencegah *path traversal*), whitelist ekstensi gambar (`jpg/jpeg/png/webp/heic`), nama berkas unik + `overwrite: true`, serta tombol hapus laporan.
- **Database Security (Supabase RLS):** `public.facilities` hanya membuka `SELECT` read-only. `public.emergency_reports` dan `public.responder_push_tokens` dikunci ketat `auth.uid() = user_id`.

---

## 3. Bukti Pengujian Terautomasi

- **Unit Test (Jest):** `haversine.test.ts`, `geofence.test.ts`, `useResQMedStore.test.ts`, `reportSync.test.ts`.
- **UI Integration Test (`@testing-library/react-native`):** `EmergencyMedicalCard.test.tsx`.
- **Static Analysis:** `npx eslint src/ app.config.ts` → **0 error**.

---

## 4. Ringkasan Penerapan Nilai AIK

- **Ikhlas:** Fokus utama ResQMed adalah keselamatan manusia (SDG 3) melalui One-Tap Panic Button (`118`), kontak darurat offline-first, dan navigasi cepat ke IGD/ambulans terdekat.
- **Itqan:** Disiplin kualitas melalui refaktorisasi Zustand UDF, validasi matematis Haversine/geofencing, cleanup memori ketat, RLS & PostGIS di database, serta unit/integration testing.
- **Amanah:** Menjaga kerahasiaan data medis korban dengan enkripsi hardware-backed, perlindungan biometrik opsional, penghapusan izin berlebih (`RECORD_AUDIO`), dan nol kebocoran kredensial di repository.
