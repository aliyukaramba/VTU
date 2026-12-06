import * as SecureStore from "expo-secure-store";

/**
 * Sensitive values only (the bearer token). Never AsyncStorage, never plain files.
 * Reads and writes can fail on some devices; callers treat failure as "signed out".
 */
const TOKEN_KEY = "vtu.auth.token";

export async function readToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function deleteToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Nothing to delete is fine; the in-memory session is cleared regardless.
  }
}
