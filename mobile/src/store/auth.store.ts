import { create } from "zustand";
import { deleteToken, readToken, writeToken } from "@/storage/secure";
import type { AuthUser } from "@/types/api";

type AuthStatus = "loading" | "signedOut" | "signedIn";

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
};

export const useAuthStore = create<AuthState>((set, get) => ({
  status: "loading",
  token: null,
  user: null,

  bootstrap: async () => {
    const token = await readToken();
    if (token) {
      set({ status: "signedIn", token });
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

  signOut: async () => {
    if (get().status === "signedOut" && !get().token) return;
    await deleteToken();
    set({ status: "signedOut", token: null, user: null });
  },
}));
