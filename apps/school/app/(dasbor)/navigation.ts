import type { Role } from "@imajilearn/ui/school";
import {
  BookOpenTextIcon,
  BuildingsIcon,
  CalendarDotsIcon,
  EnvelopeSimpleOpenIcon,
  FilePlusIcon,
  FolderIcon,
  GearSixIcon,
  GraduationCapIcon,
  ListChecksIcon,
  PulseIcon,
  SealCheckIcon,
  SquaresFourIcon,
  UserCircleIcon,
  UserPlusIcon,
  UsersIcon,
  type Icon,
} from "@phosphor-icons/react";

export type NavLink = { href: string; label: string; icon: Icon; roles?: Role[]; shortcut?: string; keywords?: string };
export type NavGroup = { title: string; icon: Icon; links: NavLink[] };

const staff: Role[] = ["ADMIN", "OPERATOR"];

export const overview: NavLink = { href: "/beranda", label: "Ringkasan", icon: SquaresFourIcon, keywords: "beranda dashboard" };
export const settings: NavLink = { href: "/pengaturan", label: "Pengaturan", icon: GearSixIcon, roles: ["ADMIN"], shortcut: ",", keywords: "profil npsn" };

const groups: NavGroup[] = [
  {
    title: "Sekolah",
    icon: BuildingsIcon,
    links: [
      { href: "/anggota", label: "Anggota & Peran", icon: UsersIcon, roles: staff, keywords: "guru operator admin" },
      { href: "/undangan", label: "Undangan", icon: EnvelopeSimpleOpenIcon, roles: staff, keywords: "undang email" },
      settings,
      { href: "/akun", label: "Akun Saya", icon: UserCircleIcon, keywords: "kata sandi google profil" },
    ],
  },
  {
    title: "Pemantauan ImajiLearn",
    icon: PulseIcon,
    links: [
      { href: "/supervisi", label: "Adopsi & Supervisi Guru", icon: ListChecksIcon, roles: staff, keywords: "catatan guru perangkat pengajuan akreditasi" },
      { href: "/kelas-resmi", label: "Kelas Resmi", icon: GraduationCapIcon, roles: staff, keywords: "penugasan murid nilai presensi jurnal cadangan" },
      { href: "/pemantauan", label: "Aktivitas Kelas & Murid", icon: PulseIcon, roles: staff, keywords: "kelas pemantauan kehadiran nilai jurnal" },
      { href: "/laporan", label: "Laporan & Paket Bukti", icon: SealCheckIcon, roles: staff, keywords: "paket bukti terkunci xlsx csv semester" },
      { href: "/pustaka", label: "Pustaka Bersama", icon: BookOpenTextIcon, roles: staff, keywords: "berbagi perangkat materi lkpd ujian salin" },
    ],
  },
  {
    title: "Administrasi Sekolah",
    icon: FolderIcon,
    links: [{ href: "/kalender", label: "Kalender & Jadwal", icon: CalendarDotsIcon, roles: staff, keywords: "libur pelajaran" }],
  },
];

export const entryLinks: NavLink[] = [
  { href: "/baru", label: "Buat sekolah baru", icon: FilePlusIcon, keywords: "daftar" },
  { href: "/gabung", label: "Gabung dengan undangan", icon: UserPlusIcon, keywords: "undangan tautan" },
];

/** Hiding a link is only navigation. The API checks the same roles on every request. */
export const canOpen = (link: NavLink, role?: Role) => !link.roles || (role !== undefined && link.roles.includes(role));

export const groupsFor = (role?: Role) => groups.map((group) => ({ ...group, links: group.links.filter((link) => canOpen(link, role)) })).filter((group) => group.links.length > 0);

export const isCurrent = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
