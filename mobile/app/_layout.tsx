import "../global.css";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator, AppState, View } from "react-native";
import { queryClient } from "@/query/client";
import { useAuthStore } from "@/store/auth.store";
import { ToastProvider } from "@/components/Toast";
import { useTheme, spacing, fontSize } from "@/theme";
import { HeaderBack } from "@/components/HeaderBack";
import * as Notifications from "expo-notifications";
import { registerForPush, routeForNotificationData } from "@/notifications/push";
import { hasSeenWelcome } from "@/storage/onboarding";
import { ScLogo } from "@/components/ScLogo";
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans";
import { LockScreen } from "@/components/LockScreen";

/** Lock the app when it has been in the background this long. Short trips (a Face ID prompt, a share sheet) don't lock it. */
const LOCK_AFTER_MS = 60_000;

export default function RootLayout() {
  // Load the brand font before anything renders, so text never flashes in the system font.
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthGate />
          </ToastProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Screens that work without signing in: the Home and Services tabs (which show a
 * guest view) and the auth screens. Everything else asks the user to sign in.
 */
function isPublicRoute(segments: readonly string[]): boolean {
  const [first, second] = segments;
  if (first === undefined || first === "index" || first === "(auth)") return true;
  if (first === "(tabs)") return second === undefined || second === "index" || second === "services";
  return false;
}

/**
 * Signed-out users can browse the public screens; protected screens send them to sign-in.
 * Signed-in users are kept out of the auth screens.
 * Clearing the query cache on sign-out stops one account's data showing for the next user.
 */
function AuthGate() {
  const status = useAuthStore((s) => s.status);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const lockIfEnabled = useAuthStore((s) => s.lockIfEnabled);
  const segments = useSegments();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  // null until the first-run flag is read, so signed-out users are not sent to the wrong screen.
  const [welcomeSeen, setWelcomeSeen] = useState<boolean | null>(null);

  useEffect(() => {
    bootstrap();
    hasSeenWelcome().then(setWelcomeSeen);
  }, [bootstrap]);

  // Lock after a long time in the background (only when the app-lock setting is on).
  useEffect(() => {
    let backgroundedAt: number | null = null;
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "background") {
        backgroundedAt ??= Date.now();
      } else if (next === "active") {
        const away = backgroundedAt === null ? 0 : Date.now() - backgroundedAt;
        backgroundedAt = null;
        if (away >= LOCK_AFTER_MS) lockIfEnabled();
      }
    });
    return () => sub.remove();
  }, [lockIfEnabled]);

  // Register this device for push once the user is signed in.
  useEffect(() => {
    if (status === "signedIn") registerForPush();
  }, [status]);

  // Open the renewal screen when a reminder is tapped, including when it opened the app from closed.
  useEffect(() => {
    if (status !== "signedIn") return;
    const open = (data: unknown) => {
      const path = routeForNotificationData(data);
      if (path) router.push(path as never);
    };
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;
        open(response.notification.request.content.data);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener((response) =>
      open(response.notification.request.content.data)
    );
    return () => sub.remove();
  }, [status, router]);

  useEffect(() => {
    if (status === "loading" || welcomeSeen === null) return;
    const inAuth = segments[0] === "(auth)";
    if (status === "signedOut") {
      queryClient.clear();
      // First launch on this device: show the welcome slides before anything else.
      if (!welcomeSeen && !inAuth) router.replace("/(auth)/welcome");
      else if (!isPublicRoute(segments)) router.replace("/(auth)/login");
    } else if (status === "signedIn" && inAuth) {
      router.replace("/(tabs)");
    }
  }, [status, segments, router, welcomeSeen]);

  if (status === "loading" || welcomeSeen === null) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background, gap: spacing.xl }}>
        <ScLogo width={96} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (status === "locked") {
    return (
      <>
        <StatusBar style={isDark ? "light" : "dark"} />
        <LockScreen />
      </>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text, fontWeight: "700", fontSize: fontSize.subtitle },
          headerTitleAlign: "center",
          headerShadowVisible: false,
          headerLeft: ({ canGoBack }) => (canGoBack ? <HeaderBack /> : null),
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="airtime/index" options={{ title: "Buy airtime" }} />
        <Stack.Screen name="data/index" options={{ title: "Buy data" }} />
        <Stack.Screen name="electricity/index" options={{ title: "Electricity" }} />
        <Stack.Screen name="cable-tv/index" options={{ title: "Cable TV" }} />
        <Stack.Screen name="wallet/index" options={{ title: "Wallet" }} />
        <Stack.Screen name="referrals/index" options={{ title: "Refer & earn" }} />
        <Stack.Screen name="merchant/index" options={{ title: "Merchant account" }} />
        <Stack.Screen name="giveaway/index" options={{ title: "Send to many" }} />
        <Stack.Screen name="spending/index" options={{ title: "Spending" }} />
        <Stack.Screen name="beneficiaries/index" options={{ title: "Saved numbers" }} />
        <Stack.Screen name="giveaway/[id]" options={{ title: "Giveaway" }} />
        <Stack.Screen name="transactions/[id]" options={{ title: "Receipt" }} />
        <Stack.Screen name="notifications/index" options={{ title: "Notifications" }} />
        <Stack.Screen name="profile/edit" options={{ title: "Edit profile" }} />
        <Stack.Screen name="profile/password" options={{ title: "Change password" }} />
        <Stack.Screen name="profile/pin" options={{ title: "Transaction PIN" }} />
        <Stack.Screen name="profile/biometrics" options={{ title: "Face ID & fingerprint" }} />
        <Stack.Screen name="profile/verify" options={{ title: "Verify account" }} />
        <Stack.Screen name="profile/delete" options={{ title: "Delete account" }} />
      </Stack>
    </>
  );
}
