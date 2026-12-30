import { Stack } from 'expo-router';

export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#11041f' },
        headerTintColor: '#f5efff',
        contentStyle: { backgroundColor: '#11041f' },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="create" options={{ title: 'Nové přání' }} />
      <Stack.Screen name="calendar" options={{ title: 'Kalendář' }} />
      <Stack.Screen name="pricing" options={{ title: 'Ceník' }} />
      <Stack.Screen name="share/[id]" options={{ title: 'Hudební přání' }} />
    </Stack>
  );
}
