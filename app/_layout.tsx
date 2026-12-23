import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { MarkersProvider } from '@/contexts/MarkersContext';

export default function RootLayout() {
  return (
    <MarkersProvider>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="marker/[id]" options={{ title: 'Метка' }} />
        <Stack.Screen name="+not-found" options={{ title: 'Страница не найдена' }} />
      </Stack>
      <StatusBar style="auto" />
    </MarkersProvider>
  );
}
