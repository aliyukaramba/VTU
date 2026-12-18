import { create } from "zustand";
import { deleteToken, readToken, writeToken } from "@/storage/secure";
import { clearSavedPayPin, isAppLockOn } from "@/storage/biometric";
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

  signOut: async () => {
    if (get().status === "signedOut" && !get().token) return;
    await clearSavedPayPin();
    await deleteToken();
    set({ status: "signedOut", token: null, user: null });
  },
}));
