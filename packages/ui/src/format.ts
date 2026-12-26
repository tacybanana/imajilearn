const locale = "id-ID";

/** 25 Desember 2026 */
export const longDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });

/** 25 Des 2026 */
export const mediumDate = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

/** Formats a date without a time. Reading it as UTC keeps the day the same in every zone. */
export const calendarDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** 25 Des */
export const shortDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });

type DayStyle = Intl.DateTimeFormatOptions;

/** A calendar day or month in the language of the screen: 25 Des 2026, or Desember 2026 with { month: "long", year: "numeric" }. */
export const dayText = (day: string, lang: string, style: DayStyle = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(day.length === 7 ? `${day}-01` : day).toLocaleDateString(lang === "en" ? "en" : locale, { ...style, timeZone: "UTC" });

/** Today in a time zone as YYYY-MM-DD. */
export const dayIn = (timeZone: string, now = new Date()) => now.toLocaleDateString("sv-SE", { timeZone });

/** The day of a moment, in the zone the whole product counts days in. */
export const momentDay = (iso: string, lang: string) => dayText(dayIn("Asia/Jakarta", new Date(iso)), lang);

/** Today on this device as YYYY-MM-DD, for the default of a date input. */
export const localDay = () => new Date().toLocaleDateString("sv-SE");

/** 25 Des 2026, 14.05 */
export const dateTime = (iso: string) => new Date(iso).toLocaleString(locale, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** 25 Des, 14.05, on the clock of this device and in the language of the screen. */
export const momentText = (iso: string, lang: string) =>
  new Date(iso).toLocaleString(lang === "en" ? "en" : locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const rupiah = (amount: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
