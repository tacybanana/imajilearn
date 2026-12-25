type Env = Record<string, string | undefined>;

/** Product URLs come from the build environment so a preview can point anywhere without a code change. */
export function productLinks(env: Env) {
  const production = env.APP_ENV === "production";
  const read = (key: "GURU_URL" | "SCHOOL_URL", fallback: string) => {
    const value = env[key]?.trim() || (production ? "" : fallback);
    if (!URL.canParse(value)) throw new Error(`${key} harus berisi URL lengkap`);
    const { protocol } = new URL(value);
    if (protocol !== "https:" && (production || protocol !== "http:")) throw new Error(`${key} harus memakai HTTPS`);
    return value;
  };
  return { guru: read("GURU_URL", "http://localhost:3101"), school: read("SCHOOL_URL", "http://localhost:3102") };
}
