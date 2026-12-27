import { memo, useCallback } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import type { MedicalProfile } from "../types/emergency";
import { dialEmergencyNumber } from "../utils/permissions";

type EmergencyMedicalCardProps = {
  profile: MedicalProfile;
  medicalNote?: string | null;
};

/**
 * Kartu Medis Darurat kontras tinggi untuk ditunjukkan cepat ke paramedis
 * di lokasi kejadian (berisi golongan darah, catatan alergi, dan kontak utama).
 */
function EmergencyMedicalCardBase({
  profile,
  medicalNote,
}: EmergencyMedicalCardProps) {
  const handleCallContact = useCallback(async () => {
    if (!profile.emergencyContact) return;
    const result = await dialEmergencyNumber(profile.emergencyContact);
    if (!result.ok && result.error) {
      Alert.alert("Panggil Kontak Darurat", result.error);
    }
  }, [profile.emergencyContact]);

  return (
    <View style={styles.card} accessibilityLabel="Kartu medis darurat">
      <View style={styles.headerRow}>
        <Text style={styles.badge}>KARTU MEDIS DARURAT</Text>
        <View style={styles.bloodBox}>
          <Text style={styles.bloodLabel}>GOL</Text>
          <Text style={styles.bloodValue}>{profile.bloodType || "-"}</Text>
        </View>
      </View>

      <Text style={styles.name}>{profile.fullName || "Nama belum diisi"}</Text>

      {medicalNote ? (
        <Text style={styles.note}>Alergi/Kondisi: {medicalNote}</Text>
      ) : (
        <Text style={styles.noteMuted}>Tidak ada catatan alergi tambahan.</Text>
      )}

      {profile.emergencyContact ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hubungi kontak darurat ${profile.emergencyContact}`}
          onPress={() => void handleCallContact()}
          style={({ pressed }) => [styles.callBtn, pressed && styles.pressed]}
        >
          <Text style={styles.callLabel}>
            Hubungi Kontak Utama: {profile.emergencyContact}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const EmergencyMedicalCard = memo(EmergencyMedicalCardBase);

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#7f1d1d",
    borderRadius: 14,
    padding: 16,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    color: "#fecaca",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  bloodBox: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignItems: "center",
  },
  bloodLabel: {
    fontSize: 9,
    fontWeight: "800",
    color: "#7f1d1d",
  },
  bloodValue: {
    fontSize: 20,
    fontWeight: "900",
    color: "#b91c1c",
  },
  name: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "800",
  },
  note: {
    color: "#fee2e2",
    fontSize: 14,
    fontWeight: "600",
  },
  noteMuted: {
    color: "#fca5a5",
    fontSize: 13,
  },
  callBtn: {
    marginTop: 4,
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  callLabel: {
    color: "#7f1d1d",
    fontSize: 14,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.85,
  },
});
