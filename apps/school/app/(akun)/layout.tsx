import { Suspense, type ReactNode } from "react";
import { LightMark } from "../brand";
import "./auth.css";
import { GlassPanel } from "./glass-panel";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-card">
        <div>
          <Suspense>{children}</Suspense>
        </div>
      </section>
      <aside className="auth-panel">
        <GlassPanel />
        <div className="auth-identity">
          <LightMark size={40} />
          <p>
            <strong>ImajiLearn Sekolah</strong>
            <span>Dashboard Administrasi SD</span>
          </p>
        </div>
        <blockquote>“Setiap administrasi sekolah tersusun rapi dalam satu ruang tanpa mengulang pekerjaan yang sama.”</blockquote>
      </aside>
    </main>
  );
}
