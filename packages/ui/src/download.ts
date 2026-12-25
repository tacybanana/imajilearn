import { ApiError } from "@imajilearn/api-client";

/** Downloads a file through fetch, because a plain link would save an API error as if it were the file. */
export async function download(path: string) {
  let response: Response;
  try {
    response = await fetch(path, { credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "OFFLINE", "Tidak terhubung ke server. Periksa koneksi lalu coba lagi.");
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as { error?: { code: string; message: string } } | undefined;
    throw new ApiError(response.status, body?.error?.code ?? "UNKNOWN", body?.error?.message ?? "Unduhan gagal. Coba lagi.");
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "unduhan";
  link.click();
  URL.revokeObjectURL(url);
}
