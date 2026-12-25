import { existsSync } from "node:fs";
import type { ExpoConfig, ConfigContext } from "expo/config";

/**
 * PROPOSED VALUES — confirm before any store submission (see README §Identifiers).
 * The brief asked that app name, bundle ID and package name are not invented
 * silently; these are placeholders that are clearly marked and easy to change.
 */
const APP_NAME = "SC Data";
const APP_SLUG = "vtu-mobile";
const IOS_BUNDLE_ID = "com.sentinelcore.scdata";
const ANDROID_PACKAGE = "com.sentinelcore.scdata";
const SCHEME = "vtu";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  scheme: SCHEME,
  version: "1.0.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  // Start-up screen: the SC logo on white, shown while the app loads.
  splash: { image: "./assets/splash.png", resizeMode: "contain", backgroundColor: "#FFFFFF" },
  ios: {
    supportsTablet: true,
    bundleIdentifier: IOS_BUNDLE_ID,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#123F78",
    },
    permissions: [],
    blockedPermissions: ["android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE"],
    // Firebase config for Android push. Added only once the file is downloaded from the Firebase console
    // (place it at mobile/google-services.json), so builds don't break before then.
    ...(existsSync("./google-services.json") ? { googleServicesFile: "./google-services.json" } : {}),
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-font",
    ["expo-local-authentication", { faceIDPermission: "Use Face ID to unlock SC Data and confirm payments." }],
    "expo-sharing",
    [
      "expo-build-properties",
      {
        android: {
          // Strip unused code and resources from release builds (smaller download and install).
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // Test APKs only need the chip type of current phones. Store (AAB) builds keep all
          // chip types, so older 32-bit phones can still install from Google Play.
          ...(process.env.EAS_BUILD_PROFILE === "preview" ? { buildArchs: ["arm64-v8a"] } : {}),
        },
      },
    ],
  ],
  experiments: { typedRoutes: true },
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
    appEnv: process.env.EXPO_PUBLIC_APP_ENV ?? "development",
    eas: { projectId: process.env.EAS_PROJECT_ID ?? "c961ebf7-f564-4550-b2d0-65dd79249044" },
  },
});
