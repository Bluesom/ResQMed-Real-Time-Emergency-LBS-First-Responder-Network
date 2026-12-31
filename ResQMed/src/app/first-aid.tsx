import { useCallback } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";

import { FIRST_AID_GUIDES } from "@/constants/firstAid";
import { dialEmergencyNumber } from "@/utils/permissions";

export default function FirstAidScreen() {
  const isDark = useColorScheme() === "dark";

  const handleCall118 = useCallback(async () => {
    const result = await dialEmergencyNumber("118");
    if (!result.ok && result.error) {
      Alert.alert("Panggilan Darurat 118", result.error);
    }
  }, []);

  return (
    <ScrollView
      style={[styles.screen, isDark && styles.screenDark]}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.title, isDark && styles.textDark]}>
        Panduan P3K Offline
      </Text>
      <Text style={[styles.subtitle, isDark && styles.subDark]}>
        Selalu tersedia tanpa koneksi internet. Panduan ini bersifat pertolongan
        awal — tetap hubungi tenaga medis profesional.
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Panggil ambulans 118"
        onPress={() => void handleCall118()}
        style={({ pressed }) => [styles.callButton, pressed && styles.pressed]}
      >
        <Text style={styles.callText}>Panggil Ambulans 118 Sekarang</Text>
      </Pressable>

      {FIRST_AID_GUIDES.map((guide) => (
        <View
          key={guide.id}
          style={[styles.card, isDark && styles.cardDark]}
        >
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, isDark && styles.textDark]}>
              {guide.title}
            </Text>
            <Text
              style={[
                styles.badge,
                guide.urgency === "KRITIS"
                  ? styles.badgeCritical
                  : guide.urgency === "TINGGI"
                    ? styles.badgeHigh
                    : styles.badgeMedium,
              ]}
            >
              {guide.urgency}
            </Text>
          </View>

          {guide.steps.map((step, index) => (
            <Text
              key={`${guide.id}-${index}`}
              style={[styles.step, isDark && styles.subDark]}
            >
              {index + 1}. {step}
            </Text>
          ))}

          <View style={[styles.warningBox, isDark && styles.warningBoxDark]}>
            <Text style={styles.warningText}>Catatan: {guide.warning}</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f8fafc" },
  screenDark: { backgroundColor: "#020617" },
  container: { padding: 16, gap: 12, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  subtitle: { fontSize: 13, color: "#475569", lineHeight: 19 },
  callButton: {
    backgroundColor: "#b91c1c",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  callText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    gap: 6,
  },
  cardDark: { backgroundColor: "#0f172a", borderColor: "#1e293b" },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: "800", color: "#0f172a" },
  badge: {
    fontSize: 10,
    fontWeight: "900",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
    color: "#ffffff",
  },
  badgeCritical: { backgroundColor: "#b91c1c" },
  badgeHigh: { backgroundColor: "#d97706" },
  badgeMedium: { backgroundColor: "#0f766e" },
  step: { fontSize: 13, color: "#334155", lineHeight: 19 },
  warningBox: {
    marginTop: 4,
    backgroundColor: "#fef2f2",
    borderRadius: 8,
    padding: 8,
  },
  warningBoxDark: { backgroundColor: "#450a0a" },
  warningText: { fontSize: 12, fontWeight: "700", color: "#dc2626" },
  textDark: { color: "#f8fafc" },
  subDark: { color: "#cbd5e1" },
  pressed: { opacity: 0.85 },
});
