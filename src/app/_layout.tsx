import { AnekDevanagari_600SemiBold } from '@expo-google-fonts/anek-devanagari/600SemiBold';
import { AnekLatin_400Regular } from '@expo-google-fonts/anek-latin/400Regular';
import { AnekLatin_500Medium } from '@expo-google-fonts/anek-latin/500Medium';
import { AnekLatin_600SemiBold } from '@expo-google-fonts/anek-latin/600SemiBold';
import { AnekLatin_700Bold } from '@expo-google-fonts/anek-latin/700Bold';
import { AnekLatin_800ExtraBold } from '@expo-google-fonts/anek-latin/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from '@/components/feedback';
import { Opening } from '@/components/Opening';
import { cancelReminders, syncReminders } from '@/hooks/useNotifications';
import { StoreProvider, useStore } from '@/store';
import { colors } from '@/theme';

function AuthGate() {
  const { loading, profile } = useStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const onOnboarding = segments[0] === 'onboarding';
    if (!profile?.onboarded && !onOnboarding) router.replace('/onboarding');
    if (profile?.onboarded && onOnboarding) router.replace('/(tabs)');
  }, [loading, profile, segments, router]);

  const onboarded = !!profile?.onboarded;
  useEffect(() => {
    if (loading) return;
    if (onboarded) syncReminders();
    else cancelReminders();
  }, [loading, onboarded]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    AnekLatin_400Regular,
    AnekLatin_500Medium,
    AnekLatin_600SemiBold,
    AnekLatin_700Bold,
    AnekLatin_800ExtraBold,
    AnekDevanagari_600SemiBold,
  });

  // A font failure falls back to system type rather than a blank app.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.haldi }} />;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <AuthGate />
          <Stack
            id="root"
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}
          >
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
            <Stack.Screen name="add-food" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
          <Opening />
        </ToastProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
