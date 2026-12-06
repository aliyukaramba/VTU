import axios from "axios";
import { GENERIC_MESSAGE, NETWORK_MESSAGE, SESSION_EXPIRED_MESSAGE } from "@/constants/messages";

/** Normalised error every screen can rely on. `message` is always customer-safe. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly isNetwork: boolean;

  constructor(message: string, status: number | null, code: string | null = null, isNetwork = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.isNetwork = isNetwork;
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;

  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return new ApiError(NETWORK_MESSAGE, null, err.code === "ECONNABORTED" ? "TIMEOUT" : "NETWORK", true);
    }
    const status = err.response.status;
    const data = err.response.data as { error?: unknown; code?: unknown } | undefined;
    const message = typeof data?.error === "string" && data.error.length > 0 ? data.error : defaultMessageForStatus(status);
    const code = typeof data?.code === "string" ? data.code : null;
    return new ApiError(message, status, code);
  }

  if (err instanceof Error) return new ApiError(GENERIC_MESSAGE, null, null);
  return new ApiError(GENERIC_MESSAGE, null, null);
}

function defaultMessageForStatus(status: number): string {
  if (status === 401) return SESSION_EXPIRED_MESSAGE;
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (status >= 500) return GENERIC_MESSAGE;
  return "That didn't work. Please check your details and try again.";
}
