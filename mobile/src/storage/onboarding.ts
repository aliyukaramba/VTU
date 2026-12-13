import * as SecureStore from "expo-secure-store";

/**
 * Whether the welcome slides have been dismissed on this device. Not sensitive; SecureStore is used
 * because it is already a dependency and avoids adding another storage package.
 * Read failures count as "not seen", so the slides show again rather than hiding.
 */
const KEY = "vtu.onboarding.welcomeSeen";

export async function hasSeenWelcome(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markWelcomeSeen(): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, "1");
  } catch {
    // If this fails the slides show once more on the next launch. Nothing else depends on it.
  }
}
