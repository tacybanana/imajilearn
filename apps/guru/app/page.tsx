import type { Metadata } from "next";
import messages from "../locales/id.json";
import { Landing } from "./landing/landing";

export const metadata: Metadata = { title: { absolute: "ImajiLearn Guru" }, description: messages["landing.heroDetail"] };

export default function LandingPage() {
  return <Landing />;
}
