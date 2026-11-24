import { Stack } from "expo-router";

export default function RootLayout() {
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
        options={{
          title: "Detail Darurat",
          presentation: "card",
        }}
      />
      <Stack.Screen
        name="privacy-storage"
        options={{
          title: "Data & Penyimpanan",
          presentation: "card",
        }}
      />
    </Stack>
  );
}