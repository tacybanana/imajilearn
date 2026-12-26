const key = (accountId: string) => `imajilearn-recent-materials:${accountId}`;

/** Materials opened on this device, latest first. */
export function recentIds(accountId: string): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key(accountId)) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberOpened(accountId: string, materialId: string) {
  try {
    localStorage.setItem(key(accountId), JSON.stringify([materialId, ...recentIds(accountId).filter((id) => id !== materialId)].slice(0, 20)));
  } catch {
    // Storage is full or switched off. The home page then lists nothing here.
  }
}
