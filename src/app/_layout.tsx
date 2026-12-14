import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import i18n from '@/i18n';
import { ApiService } from '@/services/api.service';
import { AnimatedSplashScreen } from '@/components/AnimatedSplashScreen';
import { PostHubProvider } from '@/context/PostHubContext';

export { ErrorBoundary } from 'expo-router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2,
      retry: 1,
    },
  },
});

function DeepLinkOAuthListener() {
  const handledOAuthStatesRef = useRef<Set<string>>(new Set());
  const qc = useQueryClient();

  useEffect(() => {
    const handleDeepLink = async (rawUrl: string | null) => {
      if (!rawUrl || !rawUrl.startsWith('posthub://oauth-callback')) return;
      try {
        const parsed = new URL(rawUrl);
        const errorParam =
          parsed.searchParams.get('error') || parsed.searchParams.get('error_description');
        if (errorParam) {
          Alert.alert(i18n.t('common.error', 'Error'), errorParam);
          return;
        }
        const state = parsed.searchParams.get('state') || '';
        const code = parsed.searchParams.get('code') || undefined;
        if (!state || !code) return;
        if (handledOAuthStatesRef.current.has(state)) return;
        handledOAuthStatesRef.current.add(state);

        const res = await ApiService.exchangeOAuth({ state, code });
        qc.setQueryData(['settings'], res.settings);
        qc.invalidateQueries({ queryKey: ['settings'] });

        Alert.alert(
          i18n.t('common.success', 'Success'),
          i18n.t('settings.oauthConnectedSuccess', {
            platform: (res.platform || 'Channel').toUpperCase(),
            defaultValue: `${(res.platform || 'Channel').toUpperCase()} connected successfully!`,
          })
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : i18n.t('settings.oauthExchangeFailed', 'Failed to complete OAuth connection.');
        Alert.alert(i18n.t('common.error', 'Error'), msg);
      }
    };

    Linking.getInitialURL()
      .then((u) => handleDeepLink(u ?? null))
      .catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => {
      void handleDeepLink(url);
    });
    return () => sub.remove();
  }, [qc]);

  return null;
}

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <I18nextProvider i18n={i18n}>
          <QueryClientProvider client={queryClient}>
            <PostHubProvider>
              <KeyboardProvider>
                <View style={styles.container}>
                  <StatusBar style="light" />
                  <DeepLinkOAuthListener />
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: '#0B0F19' },
                    }}
                  >
                    <Stack.Screen name="index" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen
                      name="credentials-manual"
                      options={{
                        headerShown: false,
                        animation: 'slide_from_right',
                      }}
                    />
                    <Stack.Screen
                      name="models"
                      options={{
                        headerShown: false,
                        animation: 'slide_from_bottom',
                        sheetAllowedDetents: [0.85, 1],
                        sheetGrabberVisible: true,
                        presentation: 'formSheet',
                        sheetCornerRadius: 28,
                        sheetElevation: 24,
                        contentStyle: {
                          flex: 1,
                          backgroundColor: '#111827',
                        },
                      }}
                    />
                    <Stack.Screen
                      name="modals/channel-config"
                      options={{
                        headerShown: false,
                        animation: 'slide_from_bottom',
                        sheetAllowedDetents: [0.85, 1],
                        sheetGrabberVisible: true,
                        presentation: 'formSheet',
                        animationDuration: 400,
                        fullScreenGestureEnabled: true,
                        animationMatchesGesture: true,
                        gestureDirection: 'vertical',
                        sheetCornerRadius: 28,
                        sheetElevation: 24,
                        sheetExpandsWhenScrolledToEdge: true,
                        contentStyle: {
                          flex: 1,
                          backgroundColor: '#111827',
                        },
                      }}
                    />
                  </Stack>
                  {showSplash && (
                    <AnimatedSplashScreen
                      isReady={true}
                      onFinish={() => setShowSplash(false)}
                    />
                  )}
                </View>
              </KeyboardProvider>
            </PostHubProvider>
          </QueryClientProvider>
        </I18nextProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
});
