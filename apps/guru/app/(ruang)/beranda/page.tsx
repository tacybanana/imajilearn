import type { Metadata } from "next";
import { Home } from "./home";

export const metadata: Metadata = { title: "Beranda" };

export default function HomePage() {
  return <Home />;
}
