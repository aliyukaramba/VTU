import { useCallback, useRef, useState } from "react";

/**
 * Prevents double-submission of money-moving actions. The ref blocks a second tap in the same
 * tick (state updates are async, so state alone is not enough); the state drives the disabled UI.
 */
export function useSubmitGuard() {
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (inFlight.current) return undefined;
    inFlight.current = true;
    setSubmitting(true);
    try {
      return await fn();
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, []);

  return { submitting, run };
}
