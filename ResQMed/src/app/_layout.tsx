import { Stack } from "expo-router";
import "@/tasks/background";

export default function RootLayout() {
  // Expo Router provides SafeAreaProvider for the navigation tree.
  // Routes use react-native-safe-area-context SafeAreaView; avoid a nested provider.
  return (
    <Stack>
      <Stack.Screen
        name="(tabs)"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="emergency-detail"
        options={{ title: "Detail Darurat" }}
      />
      <Stack.Screen
        name="privacy-storage"
        options={{ title: "Privasi & Kontak Darurat" }}
      />
    </Stack>
  );
}
