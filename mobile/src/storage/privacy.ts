import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/**
 * Whether the wallet balance is hidden on this device. Not sensitive; SecureStore is used because it is
 * already a dependency. Read failures count as "shown", so the balance never stays hidden by accident.
 */
const KEY = "vtu.prefs.hideBalance";

export async function getHideBalance(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(KEY)) === "1";
  } catch {
    return false;
  }
}

export async function setHideBalance(hidden: boolean): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, hidden ? "1" : "0");
  } catch {
    // If this fails the choice is lost on restart. Nothing else depends on it.
  }
}

/** Reads the saved choice once on mount and returns a toggle that saves each change. */
export function useHideBalance(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let alive = true;
    void getHideBalance().then((value) => {
      if (alive) setHidden(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(() => {
    setHidden((prev) => {
      void setHideBalance(!prev);
      return !prev;
    });
  }, []);

  return [hidden, toggle];
}
