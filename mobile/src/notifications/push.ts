import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { api } from "@/api/client";

let registeredToken: string | null = null;

// Show alerts while the app is open as well as in the background.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Asks for permission, gets this device's Expo push token and registers it with the server.
 * Silent on failure: sign-in must never fail because of push.
 */
export async function registerForPush(): Promise<void> {
  if (Platform.OS !== "ios" && Platform.OS !== "android") return;
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return; // Push tokens need the EAS project ID (EAS_PROJECT_ID).

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Default",
        importance: Notifications.AndroidImportance.MAX,
      });
    }

    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted && current.canAskAgain) {
      granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (!granted) return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post("/api/mobile/push-token", { token, platform: Platform.OS });
    registeredToken = token;
  } catch {
    // Push is optional. Failing here must not break the signed-in app.
  }
}

/** The screen a tapped notification should open, for the notifications this app knows about. */
export function routeForNotificationData(data: unknown): string | null {
  const d = (data ?? {}) as Record<string, unknown>;
  if (d.kind !== "RENEWAL") return null;
  if (d.type === "ELECTRICITY") return "/electricity";
  if (d.type === "CABLE") return "/cable-tv";
  return null;
}

/** Removes this device's token on the server. Call before signing out, while the bearer token still works. */
export async function unregisterPush(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  if (!token) return;
  try {
    await api.delete("/api/mobile/push-token", { data: { token } });
  } catch {
    // Ignore. The server can't reach a token it has forgotten, and it stops sending on the next failure.
  }
}
