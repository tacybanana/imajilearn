"use client";

import { loadSubjects, Problem } from "@guru/classwork/shell";
import { SubjectManager } from "@guru/classwork/subjects";
import { Mascot } from "@guru/mascot";
import { AskDelete, useNotify } from "@guru/notify";
import { Skeleton } from "@guru/skeleton";
import { studios } from "@guru/studio/kinds";
import { loadMaterials, updateMaterial } from "@guru/studio/load";
import { UploadDialog } from "@guru/studio/upload";
import { api, call, type Schemas } from "@imajilearn/api-client";
import { Dialog, ErrorNotice, SearchField, SelectField, text, useAction, useI18n, useLoad } from "@imajilearn/ui";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FilesIcon,
  FolderCogIcon,
  FolderIcon,
  FolderInputIcon,
  MoreHorizontalIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PageTitle } from "../shell";
import "./materials.css";

type Material = Schemas["Material"];
type Subject = Schemas["Subject"];
type Open = { type: "upload" | "subjects" } | { type: "menu" | "move" | "delete"; item: Material };

const pageSize = 10;
const everything = "all";
const unfiled = "unfiled";
const characters = ["book", "pencil", "pen", "eraser"] as const;
/** A material keeps its picture when the list is sorted or filtered. */
const toneOf = (id: string) => parseInt(id.slice(-4), 16) % characters.length;

const load = () => Promise.all([loadMaterials(), loadSubjects()]).then(([materials, subjects]) => ({ materials, subjects }));

export function Materials() {
  const { t } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const state = useLoad("materials", load);
  const [query, setQuery] = useState("");
  const [archive, setArchive] = useState(search.has("arsip"));
  const [folder, setFolder] = useState(search.get("folder") ?? everything);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Open | undefined>(search.has("tambah") ? { type: "upload" } : undefined);
  const { data, error, reload } = state;
  const close = () => setOpen(undefined);
  /** Any new filter starts again on the first page. */
  const filter = (change: () => void) => {
    change();
    setPage(1);
  };

  // A shortcut on the home page picks the kind of media before the material.
  const kind = search.get("jenis");
  const segment = kind === "lkpd" || studios.some((studio) => studio.segment === kind) ? `/${kind}` : "";

  const subjects = data?.subjects ?? [];
  const subject = subjects.find((item) => item.id === folder);
  const wanted = query.trim().toLocaleLowerCase("id");
  const overview = !archive && folder === everything && !wanted;
  const inFolder = ({ subjectId }: Material) => (folder === unfiled || overview ? !subjectId : folder === everything || subjectId === folder);
  const shown = (data?.materials ?? [])
    .filter((item) => item.archived === archive && inFolder(item) && `${item.title} ${item.file?.name ?? ""}`.toLocaleLowerCase("id").includes(wanted))
    .toSorted((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const at = Math.min(page, pages);
  const showFolders = overview && subjects.length > 0;

  return (
    <>
      <PageTitle
        title={
          subject ? (
            <span className="folder-path">
              <button type="button" onClick={() => filter(() => setFolder(everything))}>
                {t("pwa.materials")}
              </button>
              <ChevronRightIcon size={20} aria-hidden />
              <span>{subject.name}</span>
            </span>
          ) : (
            t("pwa.materials")
          )
        }
      >
        <div className="mobile-actions">
          <button
            type="button"
            className="icon-btn"
            disabled={!data}
            aria-label={t("pwa.manageSubjects")}
            title={t("pwa.manageSubjects")}
            onClick={() => setOpen({ type: "subjects" })}
          >
            <FolderCogIcon size={21} aria-hidden />
          </button>
          <button type="button" className="icon-btn is-add" disabled={!data} aria-label={t("pwa.addMaterial")} onClick={() => setOpen({ type: "upload" })}>
            <PlusIcon size={25} aria-hidden />
          </button>
        </div>
      </PageTitle>
      <SearchField label={t("pwa.searchMaterials")} value={query} onChange={(event) => filter(() => setQuery(event.target.value))} />
      <div className="material-filters">
        <div role="group" aria-label={t("pwa.materialView")}>
          <button type="button" aria-pressed={!archive} onClick={() => filter(() => setArchive(false))}>
            <FilesIcon size={18} aria-hidden />
            {t("pwa.activeTab")}
          </button>
          <button type="button" aria-pressed={archive} onClick={() => filter(() => setArchive(true))}>
            <ArchiveIcon size={18} aria-hidden />
            {t("pwa.archiveTab")}
          </button>
        </div>
        <SelectField
          label={<span className="sr-only">{t("pwa.subjectFilter")}</span>}
          value={subject || folder === unfiled ? folder : everything}
          onChange={(event) => filter(() => setFolder(event.target.value))}
        >
          <option value={everything}>{t("pwa.allSubjects")}</option>
          <option value={unfiled}>{t("pwa.unfiledSubject")}</option>
          {subjects.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
      </div>
      {showFolders && (
        <div className="folder-grid">
          {subjects.map((item) => (
            <button key={item.id} type="button" onClick={() => filter(() => setFolder(item.id))}>
              <FolderIcon size={30} aria-hidden />
              <span>{item.name}</span>
            </button>
          ))}
        </div>
      )}
      {showFolders && shown.length > 0 && <h2 className="unfiled-title">{t("pwa.unfiledSubject")}</h2>}
      {!data ? (
        error ? (
          <Problem error={error} retry={reload} />
        ) : (
          <Skeleton label={t("pwa.loadingMaterials")} />
        )
      ) : shown.length > 0 ? (
        <div className="material-grid">
          {shown.slice((at - 1) * pageSize, at * pageSize).map((item) => (
            <Tile
              key={item.id}
              item={item}
              href={`/materi/${item.id}${segment}`}
              subject={subjects.find(({ id }) => id === item.subjectId)?.name}
              onMenu={() => setOpen({ type: "menu", item })}
            />
          ))}
        </div>
      ) : (
        !showFolders && (
          <div className="mobile-empty">
            <Mascot kind="correction" />
            <div>
              <h2>{t(wanted ? "pwa.noMaterialMatch" : archive ? "pwa.emptyArchive" : "pwa.noMaterials")}</h2>
              {!archive && !wanted && (
                <button type="button" className="btn btn-primary" onClick={() => setOpen({ type: "upload" })}>
                  <PlusIcon size={18} aria-hidden />
                  {t("pwa.addMaterial")}
                </button>
              )}
            </div>
          </div>
        )
      )}
      {pages > 1 && (
        <nav className="material-pages" aria-label={t("pwa.materialPages")}>
          <button type="button" className="icon-btn" aria-label={t("pwa.previousPage")} disabled={at === 1} onClick={() => setPage(at - 1)}>
            <ChevronLeftIcon size={20} aria-hidden />
          </button>
          <span>
            {at} / {pages}
          </span>
          <button type="button" className="icon-btn" aria-label={t("pwa.nextPage")} disabled={at === pages} onClick={() => setPage(at + 1)}>
            <ChevronRightIcon size={20} aria-hidden />
          </button>
        </nav>
      )}
      {open?.type === "upload" && data && (
        <UploadDialog subjects={subjects} startSubject={subject?.id} onClose={close} onSaved={(material) => router.push(`/materi/${material.id}${segment}`)} />
      )}
      {open?.type === "subjects" && <SubjectManager subjects={subjects} onChange={reload} onClose={close} />}
      {open && "item" in open && <ItemDialogs key={open.type} open={open} subjects={subjects} onOpen={setOpen} onClose={close} onChanged={reload} />}
    </>
  );
}

function Tile({ item, href, subject, onMenu }: { item: Material; href: string; subject?: string; onMenu: () => void }) {
  const { t } = useI18n();
  const tone = toneOf(item.id);
  return (
    <article className="material-tile">
      <Link href={href} aria-label={t("pwa.openItem", { name: item.title })}>
        <span className={`material-picture is-tone-${tone}`}>
          <Mascot kind={characters[tone]} />
        </span>
        <span className="material-caption">
          <strong>{item.title}</strong>
          <small>{subject ?? item.file?.name ?? t("pwa.materialText")}</small>
          {item.problem && <span className="material-problem">{t("pwa.textUnavailable")}</span>}
        </span>
      </Link>
      {item.pinned && <PinIcon size={16} className="material-pin" aria-label={t("pwa.pinned")} />}
      <button type="button" className="icon-btn" aria-label={t("pwa.manageItem", { name: item.title })} onClick={onMenu}>
        <MoreHorizontalIcon size={20} aria-hidden />
      </button>
    </article>
  );
}

type ItemProps = { open: Extract<Open, { item: Material }>; subjects: Subject[]; onOpen: (open: Open) => void; onClose: () => void; onChanged: () => void };

function ItemDialogs({ open: { type, item }, subjects, onOpen, onClose, onChanged }: ItemProps) {
  const { t } = useI18n();
  const notify = useNotify();
  const { run, busy, error } = useAction();
  const path = { id: item.id };
  const change = (patch: Partial<Pick<Material, "pinned" | "archived" | "subjectId">>, done: string) =>
    run(async () => {
      await updateMaterial(item, patch);
      notify(t(done));
      onChanged();
      onClose();
    });
  if (type === "delete") {
    return (
      <AskDelete
        title={t("pwa.confirmDeleteMaterial")}
        body={<p>{t("pwa.materialDeleteDetail", { name: item.title })}</p>}
        action={t("pwa.deleteMaterial")}
        onClose={onClose}
        onConfirm={async () => {
          await call(api.DELETE("/api/v1/materials/{id}", { params: { path, query: { version: item.version } } }));
          notify(t("pwa.materialDeleted"), "delete");
          onChanged();
        }}
      />
    );
  }
  if (type === "move") {
    return (
      <Dialog title={t("pwa.moveMaterial")} locked={busy} onClose={onClose}>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            void change({ subjectId: text(new FormData(event.currentTarget), "subjectId") || null }, "pwa.materialMoved");
          }}
        >
          <SelectField label={t("pwa.subject")} name="subjectId" defaultValue={item.subjectId ?? ""}>
            <option value="">{t("pwa.unfiledSubject")}</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </SelectField>
          <ErrorNotice error={error} />
          <button className="btn btn-primary" disabled={busy}>
            {t("pwa.move")}
            <ArrowRightIcon size={18} aria-hidden />
          </button>
        </form>
      </Dialog>
    );
  }
  return (
    <Dialog title={item.title} locked={busy} onClose={onClose}>
      <div className="sheet-menu">
        <button type="button" disabled={busy} onClick={() => change({ pinned: !item.pinned }, item.pinned ? "pwa.materialUnpinned" : "pwa.materialPinned")}>
          {item.pinned ? <PinOffIcon size={20} aria-hidden /> : <PinIcon size={20} aria-hidden />}
          {t(item.pinned ? "pwa.unpin" : "pwa.pin")}
        </button>
        <button type="button" disabled={busy} onClick={() => change({ archived: !item.archived }, item.archived ? "pwa.materialRestored" : "pwa.materialArchived")}>
          {item.archived ? <ArchiveRestoreIcon size={20} aria-hidden /> : <ArchiveIcon size={20} aria-hidden />}
          {t(item.archived ? "pwa.restoreMaterial" : "pwa.archive")}
        </button>
        <button type="button" disabled={busy} onClick={() => onOpen({ type: "move", item })}>
          <FolderInputIcon size={20} aria-hidden />
          {t("pwa.moveSubject")}
        </button>
        <button type="button" className="is-danger" disabled={busy} onClick={() => onOpen({ type: "delete", item })}>
          <Trash2Icon size={20} aria-hidden />
          {t("pwa.deleteMaterial")}
        </button>
      </div>
      <ErrorNotice error={error} />
    </Dialog>
  );
}
