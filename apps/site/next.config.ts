import type { NextConfig } from "next";
import { productLinks } from "./links";

const links = productLinks(process.env);

const config: NextConfig = {
  output: "export",
  poweredByHeader: false,
  env: { GURU_URL: links.guru, SCHOOL_URL: links.school },
};

export default config;
