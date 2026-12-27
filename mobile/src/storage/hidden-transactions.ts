import { useCallback, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

/**
 * Transactions the customer has removed from the home list on this device only.
 * They stay in full history on the server. One key per transaction keeps each
 * value tiny, and only the few recent rows are ever read.
 */
const prefix = "vtu.hiddenTxn.";

function keyFor(id: string) {
  return `${prefix}${id}`;
}

export async function hideTransactionLocally(id: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(keyFor(id), "1");
  } catch {
    // If this fails the row returns on the next open. Nothing else depends on it.
  }
}

/** Returns the subset of `ids` the customer has hidden on this device. */
async function readHidden(ids: string[]): Promise<Set<string>> {
  const found = await Promise.all(
    ids.map(async (id) => {
      try {
        return (await SecureStore.getItemAsync(keyFor(id))) === "1" ? id : null;
      } catch {
        return null;
      }
    })
  );
  return new Set(found.filter((id): id is string => id !== null));
}

/** Hidden ids among the given transactions, plus a function that hides one right away. */
export function useHiddenTransactions(ids: string[]): [Set<string>, (id: string) => void] {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const key = ids.join(",");

  useEffect(() => {
    let alive = true;
    if (ids.length === 0) return;
    void readHidden(ids).then((set) => {
      if (alive) setHidden(set);
    });
    return () => {
      alive = false;
    };
    // `key` changes only when the list of ids changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const hide = useCallback((id: string) => {
    setHidden((prev) => new Set(prev).add(id));
    void hideTransactionLocally(id);
  }, []);

  return [hidden, hide];
}
