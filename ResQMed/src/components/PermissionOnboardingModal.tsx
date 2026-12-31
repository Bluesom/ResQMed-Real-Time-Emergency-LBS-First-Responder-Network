import { memo } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";

import { ActionButton } from "./ActionButton";

type PermissionOnboardingModalProps = {
  visible: boolean;
  onContinue: () => void;
};

/**
 * Onboarding singkat 1 layar yang menjelaskan tujuan izin Lokasi & Kamera
 * sebelum sistem operasi menampilkan prompt izin runtime.
 */
function PermissionOnboardingModalBase({
  visible,
  onContinue,
}: PermissionOnboardingModalProps) {
  const isDark = useColorScheme() === "dark";

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onContinue}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, isDark && styles.sheetDark]}>
          <Text style={[styles.title, isDark && styles.textDark]}>
            Izin Akses ResQMed
          </Text>
          <Text style={[styles.subtitle, isDark && styles.subDark]}>
            ResQMed hanya meminta izin saat Anda mengaktifkan fitur terkait
            (Just-In-Time).
          </Text>

          <View style={[styles.item, isDark && styles.itemDark]}>
            <Text style={[styles.itemTitle, isDark && styles.textDark]}>
              Lokasi (GPS)
            </Text>
            <Text style={[styles.itemDesc, isDark && styles.subDark]}>
              Untuk menghitung jarak Haversine, mendeteksi geofence rumah sakit
              terdekat, dan membagikan koordinat darurat.
            </Text>
          </View>

          <View style={[styles.item, isDark && styles.itemDark]}>
            <Text style={[styles.itemTitle, isDark && styles.textDark]}>
              Kamera (Opsional)
            </Text>
            <Text style={[styles.itemDesc, isDark && styles.subDark]}>
              Hanya dipakai saat Anda menekan Foto Medis atau melampirkan bukti
              kondisi darurat. Disimpan lokal di sandbox perangkat.
            </Text>
          </View>

          <ActionButton
            label="Mengerti, Lanjutkan"
            variant="primary"
            onPress={onContinue}
          />
        </View>
      </View>
    </Modal>
  );
}

export const PermissionOnboardingModal = memo(PermissionOnboardingModalBase);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    padding: 20,
  },
  sheet: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 20,
    gap: 12,
  },
  sheetDark: {
    backgroundColor: "#1e293b",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },
  subtitle: {
    fontSize: 13,
    color: "#475569",
  },
  item: {
    backgroundColor: "#f1f5f9",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  itemDark: {
    backgroundColor: "#0f172a",
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0f172a",
  },
  itemDesc: {
    fontSize: 12,
    color: "#475569",
  },
  textDark: {
    color: "#f8fafc",
  },
  subDark: {
    color: "#cbd5e1",
  },
});
