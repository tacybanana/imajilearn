export const HOME = "/beranda";

/** Accepts only a path inside this app. The API applies the same rule to stored paths. */
export function safeReturn(path: string | null | undefined, fallback = HOME) {
  if (!path || path.length > 500 || !path.startsWith("/") || path.startsWith("//") || /[\\\r\n\t]/.test(path)) return fallback;
  return path;
}

export const loginPath = (returnTo: string) => `/masuk?lanjut=${encodeURIComponent(returnTo)}`;
