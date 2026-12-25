import Link from "next/link";

export function RegisterSchool() {
  return (
    <Link className="google-action" href="/baru">
      <svg width="16" height="16" viewBox="4 3 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M5 25h22M8 25V13h16v12M5 13l11-8 11 8H5ZM12 25v-7h8v7" />
      </svg>
      <span>Daftar Sekolah</span>
    </Link>
  );
}
