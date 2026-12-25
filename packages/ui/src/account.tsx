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
  if (signedOut) return <Loading label="Membuka halaman masuk" />;
  if (data) return <AccountContext value={{ me: data, reload }}>{children}</AccountContext>;
  return error ? <Failure error={error} retry={reload} /> : <Loading />;
}

export async function signOut() {
  await call(api.POST("/api/v1/auth/logout"));
}
