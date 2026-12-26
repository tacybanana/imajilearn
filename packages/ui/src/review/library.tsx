"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { ArrowCounterClockwiseIcon, BookOpenIcon, CopyIcon, FileTextIcon, ListChecksIcon, ProhibitIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Confirm, Dialog, Dismiss, Form, SearchField, SelectField, TextArea, TextField, text } from "../controls";
import { mediumDate } from "../format";
import { useAction, useLoad } from "../hooks";
import { ErrorNotice, Notice, Ready } from "../states";
import { CopyViewer } from "./copy-viewer";
import { Filter, LiveBadge, Pairs, PrintHeading, scopeText, type WorkKind } from "./parts";

type Item = Schemas["LibraryItem"];

const kinds: Record<WorkKind, string> = { MATERIAL: "Materi", LKPD: "LKPD", EXAM: "Ujian" };
const kindIcons = { MATERIAL: BookOpenIcon, LKPD: ListChecksIcon, EXAM: FileTextIcon };
const all = { q: "", kind: "", grade: "", subject: "" };

const plain = (value: string) => value.trim().toLocaleLowerCase("id");

function matches(item: Item, { q, kind, grade, subject }: typeof all) {
  return (
    (!kind || item.kind === kind) &&
    (!grade || item.grade === Number(grade)) &&
    (!subject || plain(item.subject) === subject) &&
    (!q || plain(`${item.title} ${item.description}`).includes(plain(q)))
  );
}

function subjectsOf(items: Item[]) {
  const names = new Map(items.filter((item) => item.subject).map((item) => [plain(item.subject), item.subject]));
  return [...names].sort(([a], [b]) => a.localeCompare(b, "id"));
}

/** The caller's own work, read with their own session. */
const ownWork: Record<WorkKind, () => Promise<{ id: string; title: string }[]>> = {
  MATERIAL: () => call(api.GET("/api/v1/materials")).then(({ items }) => items.filter((item) => !item.archived)),
  LKPD: () => call(api.GET("/api/v1/worksheets")).then(({ items }) => items.filter((item) => item.generatedAt)),
  EXAM: () => call(api.GET("/api/v1/exams")).then(({ items }) => items),
};

function Publish({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [kind, setKind] = useState<WorkKind>("MATERIAL");
  const [title, setTitle] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  const own = useLoad(kind, ownWork[kind]);
  const submit = async (data: FormData) => {
    await call(
      api.POST("/api/v1/school/library", {
        body: { id, kind, sourceId: text(data, "sourceId"), title: title.trim(), description: text(data, "description"), rights: data.has("rights") },
      }),
    );
    onDone();
    onClose();
  };
  return (
    <Dialog title="Bagikan perangkat Anda" onClose={onClose}>
      <Form onSubmit={submit}>
        {({ busy, field }) => (
          <>
            <Filter
              label="Jenis"
              value={kind}
              onChange={(next) => {
                setKind(next as WorkKind);
                setTitle("");
              }}
              options={Object.entries(kinds)}
            />
            <SelectField
              key={kind}
              label="Perangkat"
              name="sourceId"
              required
              defaultValue=""
              disabled={!own.data?.length}
              onChange={(event) => setTitle(own.data?.find((item) => item.id === event.target.value)?.title ?? "")}
            >
              <option value="" disabled>
                {own.data ? (own.data.length > 0 ? "Pilih perangkat" : `Belum ada ${kinds[kind]} di akun Anda`) : "Memuat…"}
              </option>
              {own.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </SelectField>
            <ErrorNotice error={own.error} />
            <TextField label="Judul di pustaka" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} error={field("title")} />
            <TextArea label="Keterangan (opsional)" name="description" rows={3} maxLength={2000} />
            <label className="check">
              <input type="checkbox" name="rights" required />
              <span>Saya berhak membagikan perangkat ini kepada guru di sekolah.</span>
            </label>
            <footer>
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {busy ? "Membagikan…" : "Bagikan ke Sekolah"}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}

function Content({ id }: { id: string }) {
  const state = useLoad(id, () => call(api.GET("/api/v1/school/library/{id}", { params: { path: { id } } })));
  return <Ready state={state}>{({ content, files }) => <CopyViewer copy={content} files={{ path: `/api/v1/school/library/${id}/files`, names: files }} />}</Ready>;
}

type DetailProps = { item: Item; busy: boolean; focus: boolean; onCopy: () => void; onRevoke: () => void };

function Detail({ item, busy, focus, onCopy, onRevoke }: DetailProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focus) return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [focus]);
  const KindIcon = kindIcons[item.kind];
  return (
    <article className="card stack" aria-label={item.title}>
      <div className="review-head">
        <h2 ref={heading} tabIndex={-1}>
          {item.title}
        </h2>
        <span className="badge badge-accent">
          <KindIcon size={14} aria-hidden /> {kinds[item.kind]}
        </span>
      </div>
      {item.description && <p className="review-prose">{item.description}</p>}
      <Pairs
        items={[
          ["Mapel dan kelas", scopeText(item) || "Tidak dicantumkan"],
          ["Dibagikan oleh", item.mine ? `${item.publisher} (Anda)` : item.publisher],
          ["Tanggal", mediumDate(item.publishedAt)],
          ["Dipakai", `${item.copies} kali`],
        ]}
      />
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onCopy}>
          <CopyIcon size={16} aria-hidden /> {busy ? "Menyalin…" : "Pakai di Akun Saya"}
        </button>
        {item.revocable && (
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onRevoke}>
            <ProhibitIcon size={16} aria-hidden /> Cabut dari Pustaka
          </button>
        )}
      </div>
      <p className="field-hint">Pembagi menyatakan berhak membagikan perangkat ini di sekolah.{item.kind === "MATERIAL" && " Gambar, lagu, dan berkas asli tidak ikut disalin."}</p>
      <Content id={item.id} />
    </article>
  );
}

function Catalog({ school, items }: { school: ReactNode; items: Item[] }) {
  return (
    <div className="print-only">
      <PrintHeading school={school} title="Katalog pustaka bersama" detail={`${items.length} perangkat`} />
      <table className="table">
        <thead>
          <tr>
            {["Judul", "Jenis", "Mapel dan kelas", "Dibagikan oleh", "Tanggal"].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.title}</th>
              <td>{kinds[item.kind]}</td>
              <td>{scopeText(item)}</td>
              <td>{item.publisher}</td>
              <td>{mediumDate(item.publishedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SharedLibrary({ school, letterhead }: { school: Schemas["School"]; letterhead?: ReactNode }) {
  const state = useLoad("library", () => call(api.GET("/api/v1/school/library")));
  const copy = useAction();
  const [filters, setFilters] = useState(all);
  const [opened, setOpened] = useState({ id: "", focus: false });
  const [message, setMessage] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [revoking, setRevoking] = useState<Item>();
  const set = (name: keyof typeof all) => (value: string) => setFilters({ ...filters, [name]: value });
  const open = (id: string) => {
    setMessage("");
    copy.clear();
    // Below this width the detail sits under the list, so the reader has to be taken there.
    setOpened({ id, focus: window.matchMedia("(max-width: 1180px)").matches });
  };
  const take = (item: Item) => {
    setMessage("");
    setOpened({ id: item.id, focus: false });
    void copy
      .run(async () => {
        const made = await call(api.POST("/api/v1/school/library/{id}/copies", { params: { path: { id: item.id } } }));
        setMessage(`${item.title} tersimpan sebagai ${kinds[made.kind]} baru di akun Anda.`);
      })
      .then(state.reload);
  };
  return (
    <Ready state={state}>
      {({ items }) => {
        const shown = items.filter((item) => matches(item, filters));
        const selected = shown.find((item) => item.id === opened.id) ?? shown[0];
        return (
          <>
            <div className="stack no-print">
              <div className="row row-between">
                <LiveBadge />
                <button type="button" className="btn" onClick={() => setPublishing(true)}>
                  <ShareNetworkIcon size={16} aria-hidden /> Bagikan Perangkat
                </button>
              </div>
              <div className="review-toolbar">
                <SearchField label="Cari judul atau keterangan" value={filters.q} onChange={(event) => set("q")(event.target.value)} />
                <Filter label="Jenis" value={filters.kind} onChange={set("kind")} options={[["", "Semua jenis"], ...Object.entries(kinds)]} />
                <Filter
                  label="Jenjang"
                  value={filters.grade}
                  onChange={set("grade")}
                  options={[["", "Semua kelas"], ...[1, 2, 3, 4, 5, 6].map((grade) => [grade, `Kelas ${grade}`] as const)]}
                />
                <Filter label="Mapel" value={filters.subject} onChange={set("subject")} options={[["", "Semua mapel"], ...subjectsOf(items)]} />
              </div>
              {message && <Notice tone="success">{message}</Notice>}
              <ErrorNotice error={copy.error} />
              {selected ? (
                <div className="review-split">
                  <section className="stack" aria-label="Daftar perangkat">
                    <p className="muted" role="status">
                      {shown.length} perangkat
                    </p>
                    <ul className="review-picks">
                      {shown.map((item) => {
                        const KindIcon = kindIcons[item.kind];
                        return (
                          <li key={item.id}>
                            <button type="button" aria-pressed={item.id === selected.id} onClick={() => open(item.id)}>
                              <KindIcon size={20} aria-hidden />
                              <span>
                                <strong>{item.title}</strong>
                                <small>{[kinds[item.kind], scopeText(item)].filter(Boolean).join(" · ")}</small>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                  <Detail
                    key={selected.id}
                    item={selected}
                    busy={copy.busy}
                    focus={opened.focus && opened.id === selected.id}
                    onCopy={() => take(selected)}
                    onRevoke={() => setRevoking(selected)}
                  />
                </div>
              ) : (
                <div className="state">
                  <p>{items.length > 0 ? "Tidak ada perangkat yang cocok." : "Belum ada perangkat di pustaka sekolah."}</p>
                  {items.length > 0 && (
                    <button type="button" className="btn" onClick={() => setFilters(all)}>
                      <ArrowCounterClockwiseIcon size={16} aria-hidden /> Hapus filter
                    </button>
                  )}
                </div>
              )}
            </div>
            <Catalog school={letterhead ?? school.name} items={shown} />
            {publishing && <Publish onDone={state.reload} onClose={() => setPublishing(false)} />}
            {revoking && (
              <Confirm
                title="Cabut dari pustaka?"
                body={<p>{revoking.title} tidak dapat disalin lagi. Salinan yang sudah diambil guru lain tetap ada di akun mereka.</p>}
                action="Cabut dari Pustaka"
                pending="Mencabut…"
                danger
                onConfirm={async () => {
                  await call(api.DELETE("/api/v1/school/library/{id}", { params: { path: { id: revoking.id } } }));
                  copy.clear();
                  setMessage("Perangkat dicabut dari pustaka.");
                  state.reload();
                }}
                onClose={() => setRevoking(undefined)}
              />
            )}
          </>
        );
      }}
    </Ready>
  );
}
