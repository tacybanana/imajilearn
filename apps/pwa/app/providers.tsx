"use client";

import { AppProviders } from "@guru/providers";
import guru from "../../guru/locales/id.json";
import own from "../locales/id.json";
import type { ReactNode } from "react";

const messages = { ...guru, ...own };
const loadEnglish = () => Promise.all([import("../../guru/locales/en.json"), import("../locales/en.json")]).then(([shared, mine]) => ({ ...shared.default, ...mine.default }));

export const Providers = ({ children }: { children: ReactNode }) => (
  <AppProviders messages={messages} loadEnglish={loadEnglish}>
    {children}
  </AppProviders>
);
