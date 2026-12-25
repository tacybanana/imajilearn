"use client";

import { useI18n } from "@imajilearn/ui";
import { SmoothScroll } from "@imajilearn/ui/smooth-scroll";
import { CircleHelpIcon, CompassIcon, CreditCardIcon, LogInIcon, RouteIcon, ShapesIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BrandLink, LanguageSwitcher } from "../brand";
import { CharacterStage } from "./characters";
import { InstallCard } from "./install-card";
import { PhoneTrio, Privacy, Stories } from "./stories";
import { Capabilities, ClosingCall, Details, Faq, Footer, FormatDetails, Surfaces, Topics, Workflow } from "./sections";
import { Showcase } from "./showcase";
import "./landing.css";

const chapters = [
  ["#fitur", "landing.navFeatures", ShapesIcon],
  ["#cara-kerja", "landing.navWorkflow", RouteIcon],
  ["#faq", "landing.navFaq", CircleHelpIcon],
] as const;

export function Landing() {
  const { t } = useI18n();
  const [paused, setPaused] = useState(false);
  return (
    <div className="landing" id="awal">
      <SmoothScroll offset={-100} />
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <header className="landing-header">
        <BrandLink href="/" className="landing-brand" mark={40} wordmark={150} />
        <nav className="landing-nav" aria-label={t("landing.nav")}>
          {chapters.map(([href, label, Icon]) => (
            <a key={href} href={href}>
              <Icon size={17} aria-hidden />
              {t(label)}
            </a>
          ))}
        </nav>
        <LanguageSwitcher className="landing-language" />
        <nav className="landing-header-actions" aria-label={t("landing.signInNav")}>
          <Link href="/masuk" className="landing-button landing-button-soft">
            <LogInIcon size={18} aria-hidden />
            {t("login")}
          </Link>
          <Link href="/demo" className="landing-button">
            <CompassIcon size={18} aria-hidden />
            {t("landing.demo")}
          </Link>
        </nav>
      </header>
      <main id="main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <h1>{t("landing.hero")}</h1>
            <p>{t("landing.heroDetail")}</p>
            <div className="landing-actions">
              <Link href="/demo" className="landing-button">
                <CompassIcon size={20} aria-hidden />
                {t("landing.demo")}
              </Link>
              <Link href="/masuk" className="landing-button landing-button-soft">
                <LogInIcon size={20} aria-hidden />
                {t("landing.teacherLogin")}
              </Link>
              <Link href="/langganan" className="landing-button landing-button-soft">
                <CreditCardIcon size={20} aria-hidden />
                {t("landing.teacherPlan")}
              </Link>
            </div>
          </div>
          <CharacterStage scenes="hero" paused={paused} onPausedChange={setPaused} />
        </section>
        <Showcase />
        <FormatDetails />
        <Workflow />
        <Stories />
        <PhoneTrio id="daily" />
        <Privacy paused={paused} />
        <PhoneTrio id="manage" />
        <Capabilities />
        <Surfaces />
        <Details />
        <Topics paused={paused} onPausedChange={setPaused} />
        <Faq />
        <ClosingCall paused={paused} />
      </main>
      <Footer />
      <InstallCard />
    </div>
  );
}
