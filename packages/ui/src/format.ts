const locale = "id-ID";

/** 25 Desember 2026 */
export const longDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

/** 25 Des 2026 */
export const mediumDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

/** Formats a date without a time. Reading it as UTC keeps the day the same in every zone. */
export const calendarDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** 25 Des */
export const shortDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });

/** Today on this device as YYYY-MM-DD, for the default of a date input. */
export const localDay = () => new Date().toLocaleDateString("sv-SE");

/** 25 Des 2026, 14.05 */
export const dateTime = (iso: string) => new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const rupiah = (amount: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
