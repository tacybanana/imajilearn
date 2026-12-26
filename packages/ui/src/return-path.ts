export const HOME = "/beranda";

/** An empty or dotted step before the query. Browsers resolve such steps, and what is left can name another site. */
const leaves = /^[^?#]*\/(\/|(\.|%2e){1,2}([/?#]|$))/i;

/** Accepts only a path inside this app. The API applies the same rule to stored paths. */
export function safeReturn(path: string | null | undefined, fallback = HOME) {
  if (!path || path.length > 500 || !path.startsWith("/") || /[\\\r\n\t]/.test(path) || leaves.test(path)) return fallback;
  return path;
}

export const loginPath = (returnTo: string) => `/masuk?lanjut=${encodeURIComponent(returnTo)}`;
