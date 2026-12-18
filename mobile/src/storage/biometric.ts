import * as SecureStore from "expo-secure-store";

/**
 * Biometric settings and the optional saved payment PIN.
 *
 * The saved PIN is the only sensitive value here. It is stored with `requireAuthentication`, so the
 * OS only releases it after Face ID, fingerprint or the device passcode succeeds. It is never stored
 * in plain form, and it is deleted on sign-out and whenever the user changes their PIN.
 * Every read and write can fail on some devices. Callers treat failure as "not available".
 */
const LOCK_FLAG_KEY = "vtu.biometric.appLock";
const PAY_FLAG_KEY = "vtu.biometric.payments";
const PAY_PIN_KEY = "vtu.pay.pin";
const SIGNIN_FLAG_KEY = "vtu.biometric.signIn";
const SIGNIN_TOKEN_KEY = "vtu.auth.signInToken";

async function readFlag(key: string): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(key)) === "1";
  } catch {
    return false;
  }
}

async function writeFlag(key: string, on: boolean): Promise<void> {
  if (on) {
    await SecureStore.setItemAsync(key, "1", { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
  } else {
    await SecureStore.deleteItemAsync(key).catch(() => {});
  }
}

export const isAppLockOn = () => readFlag(LOCK_FLAG_KEY);
export const setAppLockOn = (on: boolean) => writeFlag(LOCK_FLAG_KEY, on);

export const isPayBiometricOn = () => readFlag(PAY_FLAG_KEY);
export const setPayBiometricOn = async (on: boolean) => {
  await writeFlag(PAY_FLAG_KEY, on);
  if (!on) await clearSavedPayPin();
};

/** Saves the PIN behind a biometric check. Throws if the device has no passcode or biometrics enrolled. */
export async function savePayPin(pin: string): Promise<void> {
  await SecureStore.setItemAsync(PAY_PIN_KEY, pin, {
    requireAuthentication: true,
    authenticationPrompt: "Confirm your payment",
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

/** Returns the saved PIN after the user passes the biometric prompt, or null on cancel, failure or no PIN. */
export async function readSavedPayPin(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(PAY_PIN_KEY, {
      requireAuthentication: true,
      authenticationPrompt: "Confirm your payment",
    });
  } catch {
    return null;
  }
}

export async function clearSavedPayPin(): Promise<void> {
  await SecureStore.deleteItemAsync(PAY_PIN_KEY).catch(() => {});
}

/**
 * Sign in with Face ID or fingerprint. A copy of the session token is kept behind the biometric check, so
 * it survives sign-out. It is removed when the user turns this off, changes their password, or the server
 * refuses it (expired or past the 30-day re-sign-in limit).
 */
export const isSignInBioOn = () => readFlag(SIGNIN_FLAG_KEY);

export async function enableSignInBio(token: string): Promise<void> {
  await SecureStore.deleteItemAsync(SIGNIN_TOKEN_KEY).catch(() => {});
  await SecureStore.setItemAsync(SIGNIN_TOKEN_KEY, token, {
    requireAuthentication: true,
    authenticationPrompt: "Turn on Face ID sign-in",
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await writeFlag(SIGNIN_FLAG_KEY, true);
}

/** Returns the stored token after the biometric check, or null on cancel, failure or when not set. */
export async function readSignInBioToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(SIGNIN_TOKEN_KEY, {
      requireAuthentication: true,
      authenticationPrompt: "Sign in to SC Data",
    });
  } catch {
    return null;
  }
}

export async function disableSignInBio(): Promise<void> {
  await SecureStore.deleteItemAsync(SIGNIN_TOKEN_KEY).catch(() => {});
  await writeFlag(SIGNIN_FLAG_KEY, false);
}
