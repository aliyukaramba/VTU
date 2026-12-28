import * as SecureStore from "expo-secure-store";

const KEY = "vtu.deviceId";

/**
 * A random ID created once per install and kept in secure storage. It's only used to
 * notice several accounts on one phone, not to identify the person.
 */
export async function getDeviceId(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync(KEY);
    if (existing) return existing;
  } catch {
    // Fall through and make a new one for this session.
  }
  const id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  try {
    await SecureStore.setItemAsync(KEY, id);
  } catch {
    // Still usable for this session.
  }
  return id;
}
