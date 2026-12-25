import {
  ArrowUpRightIcon,
  BellIcon,
  BookOpenIcon,
  CalendarDotsIcon,
  CaretDownIcon,
  CaretCircleDownIcon,
  CaretCircleUpIcon,
  ChalkboardTeacherIcon,
  CheckSquareOffsetIcon,
  ClipboardTextIcon,
  DownloadSimpleIcon,
  EnvelopeIcon,
  FileTextIcon,
  GearSixIcon,
  HouseIcon,
  ListIcon,
  MagnifyingGlassIcon,
  NotebookIcon,
  PlusIcon,
  QuestionIcon,
  UsersIcon,
} from "@phosphor-icons/react/ssr";
import { Logo } from "./logo";

const menu = [
  { Icon: HouseIcon, name: "Ringkasan" },
  { Icon: UsersIcon, name: "Anggota & Peran" },
  { Icon: EnvelopeIcon, name: "Undangan", count: 3 },
  { Icon: CalendarDotsIcon, name: "Jadwal" },
  { Icon: CheckSquareOffsetIcon, name: "Presensi", count: 2 },
  { Icon: ChalkboardTeacherIcon, name: "Kelas Resmi", active: true },
  { Icon: ClipboardTextIcon, name: "Supervisi", count: 7 },
  { Icon: FileTextIcon, name: "Laporan" },
  { Icon: BookOpenIcon, name: "Pustaka Bersama", count: 5 },
];

const shares = [
  { name: "Presensi", value: 37, tone: "blue" },
  { name: "Nilai", value: 27, tone: "clay" },
  { name: "Jurnal", value: 30, tone: "sky" },
  { name: "Supervisi", value: 6, tone: "grey" },
];

const todos = [
  {
    Icon: ClipboardTextIcon,
    title: "Supervisi belum dibaca",
    change: "3%",
    down: true,
    body: "Buka salinan yang diajukan guru, lalu tulis catatan pada versi itu.",
    count: 37,
    of: "Dari semua pengajuan",
    share: 56.1,
  },
  {
    Icon: NotebookIcon,
    title: "Jurnal belum diisi",
    change: "12%",
    down: false,
    body: "Ingatkan guru yang ditugaskan sebelum laporan semester dikunci.",
    count: 73,
    of: "Dari semua pertemuan",
    share: 23.4,
  },
  {
    Icon: CheckSquareOffsetIcon,
    title: "Presensi kosong",
    change: "15%",
    down: true,
    body: "Lengkapi kelas yang belum memindai kartu atau mengisi manual.",
    count: 29,
    of: "Dari semua kelas",
    share: 64.4,
  },
];

/** A picture of the dashboard made of HTML, so it follows the theme and stays sharp. */
export function Mockup() {
  return (
    <div className="mock" role="img" aria-label="Contoh dashboard sekolah: menu di kiri, jumlah catatan kelas, dan tiga hal yang perlu ditindak. Semua angka adalah data contoh.">
      <div className="mock-side" aria-hidden>
        <div className="mock-school">
          <span className="mock-logo">
            <Logo />
          </span>
          <span>
            <strong>ImajiLearn</strong>
            Sekolah Contoh 01
          </span>
        </div>
        <ul className="mock-menu">
          {menu.map(({ Icon, name, count, active }) => (
            <li key={name} data-active={active}>
              <Icon size={16} /> {name} {count && <b>{count}</b>} {active && <CaretDownIcon size={12} />}
            </li>
          ))}
          <li className="mock-gap">
            <GearSixIcon size={16} /> Pengaturan
          </li>
          <li>
            <QuestionIcon size={16} /> Bantuan
          </li>
        </ul>
        <div className="mock-card">
          <p>
            <strong>Hari ini</strong> <span>3 kelas</span>
          </p>
          <p data-tone="green">
            Presensi 1A <strong>Siap</strong>
          </p>
          <p data-tone="blue">
            Jurnal 4B <strong>Proses</strong>
          </p>
          <p data-tone="orange">
            Kelas 6A <strong>Cek ulang</strong>
          </p>
        </div>
        <div className="mock-card">
          <p className="mock-report">
            <span className="mock-icon">
              <FileTextIcon size={14} />
            </span>
            <strong>Laporan semester</strong>
          </p>
          Laporan Sekolah Contoh 01 siap dikunci.
          <span className="mock-download">
            <DownloadSimpleIcon size={12} /> Unduh .xlsx
          </span>
        </div>
      </div>
      <div className="mock-main" aria-hidden>
        <div className="mock-top">
          <strong>Dashboard sekolah</strong>
          <span>
            Sekolah Contoh 01 <CaretDownIcon size={12} />
          </span>
          <span className="mock-search">
            <MagnifyingGlassIcon size={16} /> Cari <kbd>Ctrl K</kbd>
          </span>
          <span className="mock-user">
            <ListIcon size={16} /> <b>AM</b>
          </span>
          <span className="mock-round">
            <BellIcon size={16} />
          </span>
          <span className="mock-round mock-add">
            <PlusIcon size={16} />
          </span>
        </div>
        <div className="mock-content">
          <p className="mock-heading">Kelas resmi</p>
          <div className="mock-panel">
            <p className="mock-panel-title">
              <strong>Catatan kelas</strong>
              <span>
                Buka kelas resmi <ArrowUpRightIcon size={12} />
              </span>
            </p>
            <div className="mock-panel-body">
              <div className="mock-totals">
                <p>
                  Tercatat bulan ini
                  <span>
                    <strong>4.812</strong> <Change value="852" down={false} /> dari bulan lalu
                  </span>
                </p>
                <p>
                  Total catatan kelas
                  <span>
                    <strong>33.717</strong> <Change value="2.522" down={false} /> dari bulan lalu
                  </span>
                </p>
              </div>
              <div className="mock-shares">
                {shares.map(({ name, value, tone }) => (
                  <p key={name} data-tone={tone} style={{ flexGrow: value }}>
                    {name}
                    <strong>{value}%</strong>
                  </p>
                ))}
              </div>
            </div>
          </div>
          <div className="mock-panel">
            <p className="mock-panel-title">
              <strong>Perlu ditindak</strong>
              <span>
                Lihat semua <ArrowUpRightIcon size={12} />
              </span>
            </p>
            <div className="mock-panel-body mock-todos">
              {todos.map(({ Icon, title, change, down, body, count, of, share }) => (
                <div key={title}>
                  <p className="mock-todo">
                    <span className="mock-icon">
                      <Icon size={18} />
                    </span>
                    <strong>{title}</strong>
                    <Change value={change} down={down} warn={!down} />
                  </p>
                  <p>{body}</p>
                  <p className="mock-count">{count}</p>
                  <p className="mock-share">
                    {of} <strong>{share.toLocaleString("id-ID")}%</strong>
                  </p>
                  <span className="mock-meter" style={{ "--share": `${share}%` } as React.CSSProperties} />
                </div>
              ))}
            </div>
          </div>
          <div className="mock-panel">
            <p className="mock-panel-title">
              <strong>Kelengkapan</strong>
              <span>
                Lengkapi kelas <ArrowUpRightIcon size={12} />
              </span>
            </p>
            <div className="mock-panel-body mock-last">
              <strong>Kesiapan kelas</strong>
              <strong>Alur berkas</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Change({ value, down, warn }: { value: string; down: boolean; warn?: boolean }) {
  const Icon = down ? CaretCircleDownIcon : CaretCircleUpIcon;
  return (
    <em data-warn={warn}>
      <Icon size={12} weight="fill" /> {value}
    </em>
  );
}
