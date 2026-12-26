const valid = /^[A-HJKMNP-Z2-9]{6}$/;

/** Reads a class code the way people type it: k7q-m3p, K7Q M3P or K7QM3P. */
export function readCode(typed: string) {
  const code = typed.toUpperCase().replace(/[\s-]/g, "");
  return valid.test(code) ? code : undefined;
}

export const showCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;
