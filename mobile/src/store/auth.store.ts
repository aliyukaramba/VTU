import { create } from "zustand";
import { deleteToken, readToken, writeToken } from "@/storage/secure";
import { authApi } from "@/api/auth.api";
import { toApiError } from "@/api/errors";
import { clearSavedPayPin, disableSignInBio, enableSignInBio, isAppLockOn, readSignInBioToken } from "@/storage/biometric";
import type { AuthUser } from "@/types/api";

/** "locked": a session exists, but Face ID or fingerprint must confirm before the app opens. */
type AuthStatus = "loading" | "signedOut" | "signedIn" | "locked";

type AuthState = {
  status: AuthStatus;
  token: string | null;
  user: AuthUser | null;
  /** Restore a stored session on launch. Validity is confirmed by the first API call. */
  bootstrap: () => Promise<void>;
  /** Save a token after a successful sign-in. */
  signIn: (token: string, user: AuthUser) => Promise<void>;
  /** Replace the token after a refresh (user unchanged). */
  replaceToken: (token: string) => Promise<void>;
  /** Forget the session everywhere on this device. */
  signOut: () => Promise<void>;
  /** Lock a signed-in session when the app-lock setting is on. Does nothing otherwise. */
  lockIfEnabled: () => Promise<void>;
  /** Open a locked session after the user passes the biometric check. */
  unlock: () => void;
  /** Sign in with the biometric copy of the session. Resolves with the reason when it does not work. */
  signInWithBiometrics: () => Promise<{ ok: true } | { ok: false; reason: "cancelled" | "expired" | "error" }>;
  /** Keep a biometric copy of the current session, so sign-in with Face ID works after sign-out. */
  turnOnSignInBio: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  status: "loading",
  token: null,
  user: null,

  bootstrap: async () => {
    const token = await readToken();
    if (token) {
      const locked = await isAppLockOn();
      set({ status: locked ? "locked" : "signedIn", token });
    } else {
      set({ status: "signedOut", token: null, user: null });
    }
  },

  signIn: async (token, user) => {
    await writeToken(token);
    set({ status: "signedIn", token, user });
  },

  replaceToken: async (token) => {
    await writeToken(token);
    set({ token });
  },

  lockIfEnabled: async () => {
    if (get().status !== "signedIn") return;
    if (await isAppLockOn()) set({ status: "locked" });
  },

  unlock: () => {
    if (get().status === "locked") set({ status: "signedIn" });
  },

  signInWithBiometrics: async () => {
    const stored = await readSignInBioToken();
    if (!stored) return { ok: false, reason: "cancelled" };
    try {
      const res = await authApi.refreshWith(stored);
      // Store the fresh token in both places, so the next sign-in starts from it.
      await writeToken(res.token);
      await enableSignInBio(res.token);
      set({ status: "signedIn", token: res.token, user: null });
      return { ok: true };
    } catch (err) {
      const e = toApiError(err);
      if (e.status === 401) {
        // The server refused the copy (expired, or past the 30-day limit). Forget it, so the password is needed.
        await disableSignInBio();
        return { ok: false, reason: "expired" };
      }
      return { ok: false, reason: "error" };
    }
  },

  turnOnSignInBio: async () => {
    const token = get().token;
    if (!token) throw new Error("Sign in first to turn this on.");
    await enableSignInBio(token);
  },

  signOut: async () => {
    if (get().status === "signedOut" && !get().token) return;
    // The biometric sign-in copy is kept on purpose, so Face ID can sign the user back in.
    await clearSavedPayPin();
    await deleteToken();
    set({ status: "signedOut", token: null, user: null });
  },
}));
