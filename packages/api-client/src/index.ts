import createClient from "openapi-fetch";
import type { components, paths } from "./schema";

export type Schemas = components["schemas"];

export const api = createClient<paths>({ credentials: "same-origin" });

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly requestId?: string,
    /** A number for texts that the screen writes itself, such as the tries that are left. */ readonly count = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Resolves to the response body, or throws ApiError. Network failures get their own code so screens can offer a retry. */
export async function call<T>(request: Promise<Result<T>>): Promise<T> {
  let result: Result<T>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, "OFFLINE", "Tidak terhubung ke server. Periksa koneksi lalu coba lagi.");
  }
  if (result.response.ok) return result.data as T;
  const detail = (result.error as Partial<Schemas["Error"]> | undefined)?.error;
  throw new ApiError(result.response.status, detail?.code ?? "UNKNOWN", detail?.message ?? "Permintaan gagal. Coba lagi.", detail?.fields, detail?.requestId, detail?.count);
}
