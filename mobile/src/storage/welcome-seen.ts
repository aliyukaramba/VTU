import * as SecureStore from "expo-secure-store";

/**
 * Remembers, on this device only, that an account has dismissed the welcome popup.
 * Keyed by account id so a second account on the same phone still gets its own.
 */
const keyFor = (id: string) => `vtu.welcomeSeen.${id}`;

export async function hasSeenWelcome(id: string): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(keyFor(id))) === "1";
  } catch {
    return false;
  }
}

export async function markWelcomeSeen(id: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(keyFor(id), "1");
  } catch {
    // If this fails the popup may show once more. Harmless.
  }
}
