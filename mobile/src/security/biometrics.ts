import * as LocalAuthentication from "expo-local-authentication";

/** True when this device has Face ID, fingerprint or similar, and the user has enrolled one. */
export async function biometricsAvailable(): Promise<boolean> {
  try {
    const [hardware, enrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hardware && enrolled;
  } catch {
    return false;
  }
}

/** Asks the user to confirm with Face ID or fingerprint. Resolves false on cancel or failure. */
export async function confirmWithBiometrics(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: "Cancel" });
    return result.success;
  } catch {
    return false;
  }
}
