import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#1a1a4d' },
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: '#f9fafb' },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'InView', headerShown: false }} />
        <Stack.Screen
          name="capture/[propertyId]"
          options={{ title: 'Capture Panoramas', headerBackTitle: 'Properties' }}
        />
      </Stack>
    </SafeAreaProvider>
  )
}
