import { useEffect } from "react";
import { AppState } from "react-native";
import { syncMusic } from "@/services/offline";
import { Stack } from "expo-router";

export const unstable_settings = { initialRouteName: "index" };

export default function RootLayout() {
  useEffect(() => {
    void syncMusic();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void syncMusic();
    });
    return () => sub.remove();
  }, []);
  return (
    <Stack
      screenOptions={{
        statusBarStyle: "light",
        headerStyle: { backgroundColor: "#180528" },
        headerTintColor: "#f5efff",
        contentStyle: { backgroundColor: "#180528" },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="create" options={{ title: "Nové přání" }} />
      <Stack.Screen name="calendar" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: "Nastavení" }} />
      <Stack.Screen name="pricing" options={{ title: "Ceník" }} />
      <Stack.Screen name="share/[id]" options={{ title: "Hudební přání" }} />
    </Stack>
  );
}
