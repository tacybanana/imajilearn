"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, type ReactNode } from "react";
import { useLoad } from "./hooks";
import { loginPath } from "./return-path";
import { Failure, Loading } from "./states";

type AccountValue = { me: Schemas["Me"]; reload: () => void };

const AccountContext = createContext<AccountValue | null>(null);

export function useAccount() {
  const value = use(AccountContext);
  if (!value) throw new Error("useAccount must be used inside RequireAccount");
  return value;
}

/** Sends visitors to the login page and brings them back afterwards. The API still authorises every request. */
export function RequireAccount({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data, error, reload } = useLoad("me", () => call(api.GET("/api/v1/me")));
  const signedOut = error?.status === 401;
  useEffect(() => {
    if (signedOut) router.replace(loginPath(pathname + window.location.search + window.location.hash));
  }, [signedOut, pathname, router]);
  const id = data?.id;
  useEffect(() => {
    if (id) forget(id);
  }, [id]);
  if (signedOut) return <Loading label="Membuka halaman masuk" />;
  if (data) return <AccountContext value={{ me: data, reload }}>{children}</AccountContext>;
  return error ? <Failure error={error} retry={reload} /> : <Loading />;
}

/** Unsaved grades, attendance and notes are kept under keys that start like this and hold the account ID. */
const personal = "imajilearn-";

/** Drops what earlier people left in this browser. Without an ID it drops everything personal. */
function forget(keep?: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(personal) && !(keep && key.includes(keep))) localStorage.removeItem(key);
    }
  } catch {
    // Without storage there is nothing left behind.
  }
}

/** Callers open the next page with a full load, so nothing of this person stays in memory either. */
export async function signOut() {
  await call(api.POST("/api/v1/auth/logout"));
  forget();
}
