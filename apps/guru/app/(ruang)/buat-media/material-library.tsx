"use client";

import { api, call, type Schemas } from "@imajilearn/api-client";
import { asApiError, Dialog, Dismiss, Form, SelectField, text, useAction, useErrorText, useI18n, useLoad } from "@imajilearn/ui";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FilesIcon,
  FileTextIcon,
  FolderClosedIcon,
  FolderCogIcon,
  FolderIcon,
  FolderInputIcon,
  PinIcon,
  PinOffIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { loadSubjects, Problem } from "../../classwork/shell";
import { SubjectManager } from "../../classwork/subjects";
import { Mascot } from "../../mascot";
import { AskDelete, useNotify } from "../../notify";
import { Skeleton } from "../../skeleton";
import { studios } from "../../studio/kinds";
import { loadMaterials } from "../../studio/load";
import { UploadDialog } from "../../studio/upload";

type Material = Schemas["Material"];
type Subject = Schemas["Subject"];
type Open = { kind: "upload" | "subjects" } | { kind: "move" | "delete"; material: Material };

const pageSize = 10;
const loadLibrary = () => Promise.all([loadMaterials(), loadSubjects()]).then(([materials, subjects]) => ({ materials, subjects }));

const change = (material: Material, patch: Partial<Pick<Material, "subjectId" | "pinned" | "archived">>) => {
  const { id, version, subjectId, pinned, archived } = material;
  return call(api.PUT("/api/v1/materials/{id}", { params: { path: { id } }, body: { version, subjectId, pinned, archived, ...patch } }));
};

export function MaterialLibrary() {
  const { t } = useI18n();
  const notify = useNotify();
  const errorText = useErrorText();
  const { run, busy } = useAction();
  const state = useLoad("library", loadLibrary);
  const folderId = useSearchParams().get("folder") ?? "";
  const [archive, setArchive] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Open>();
  const close = () => setOpen(undefined);

  const { materials = [], subjects = [] } = state.data ?? {};
  const folder = subjects.find((subject) => subject.id === folderId);
  const needle = query.trim().toLowerCase();
  // Without a folder or a search, the first view only lists what lies outside every folder.
  const visible = materials.filter(
    (item) =>
      item.archived === archive &&
      (folderId ? item.subjectId === folderId : archive || needle || !item.subjectId) &&
      `${item.title} ${item.file?.name ?? ""}`.toLowerCase().includes(needle),
  );
  const folders = !archive && !folderId && !needle ? subjects : [];
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pages);
  const show = (next: { archive?: boolean; query?: string }) => {
    if (next.archive !== undefined) setArchive(next.archive);
    if (next.query !== undefined) setQuery(next.query);
    setPage(1);
  };
  const enter = (id: string) => {
    window.history.pushState(null, "", id ? `/buat-media?folder=${id}#materi` : "/buat-media#materi");
    show({ query: "" });
  };
  const update = (material: Material, patch: Parameters<typeof change>[1], message: string) =>
    run(() =>
      change(material, patch).then(
        () => {
          notify(t(message));
          state.reload();
        },
        (error: unknown) => {
          notify(errorText(asApiError(error)), "error");
          state.reload();
        },
      ),
    );

  return (
    <section id="materi" className="materials create-media-library" aria-labelledby="materials-title">
      <div className="create-media-library-heading">
        {folderId ? (
          <nav className="material-location" aria-label={t("studio.materialLocation")}>
            <h2 id="materials-title">
              <a
                href="/buat-media#materi"
                onClick={(event) => {
                  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  enter("");
                }}
              >
                {t("studio.materials")}
              </a>
              <ChevronRightIcon aria-hidden />
              <span aria-current="page">{folder?.name ?? (state.data ? t("studio.folderNotFound") : "…")}</span>
            </h2>
          </nav>
        ) : (
          <h2 id="materials-title">{t(archive ? "studio.materialArchive" : "studio.materials")}</h2>
        )}
      </div>
      <div className="material-actions">
        <div className="library-filters" role="group" aria-label={t("studio.materialView")}>
          <button type="button" aria-pressed={!archive} onClick={() => show({ archive: false })}>
            <FilesIcon size={18} aria-hidden />
            {t("studio.active")}
          </button>
          <button type="button" aria-pressed={archive} onClick={() => show({ archive: true })}>
            <ArchiveIcon size={18} aria-hidden />
            {t("studio.archive")}
          </button>
        </div>
        <div className="material-library-tools">
          <button type="button" className="manage" onClick={() => setOpen({ kind: "subjects" })}>
            <FolderCogIcon size={20} aria-hidden />
            <span>{t("studio.manageSubjects")}</span>
          </button>
          <button type="button" className="manage library-upload" disabled={!state.data} onClick={() => setOpen({ kind: "upload" })}>
            <UploadIcon size={20} aria-hidden />
            <span>{t("studio.uploadMaterial")}</span>
          </button>
        </div>
      </div>
      <label className="search-box">
        <SearchIcon size={20} aria-hidden />
        <input type="search" aria-label={t("studio.searchMaterials")} placeholder={t("studio.searchMaterials")} value={query} onChange={(event) => show({ query: event.target.value })} />
      </label>
      {folders.length > 0 && (
        <div className="subject-folder-grid">
          {folders.map((subject) => (
            <button key={subject.id} type="button" className="subject-folder" onClick={() => enter(subject.id)}>
              <span className="subject-folder-icon" aria-hidden>
                <FolderIcon size={48} strokeWidth={1.5} />
                <FolderClosedIcon className="folder-flap" size={48} strokeWidth={1.5} />
              </span>
              <span>{subject.name}</span>
            </button>
          ))}
        </div>
      )}
      {folders.length > 0 && visible.length > 0 && <h3 className="unfiled-heading">{t("studio.noSubject")}</h3>}
      {!state.data ? (
        state.error ? (
          <Problem error={state.error} retry={state.reload} />
        ) : (
          <Skeleton label={t("studio.loadingMaterials")} />
        )
      ) : visible.length > 0 ? (
        <div className="material-list">
          {visible.slice((current - 1) * pageSize, current * pageSize).map((item) => (
            <Card key={item.id} material={item} busy={busy} onUpdate={update} onOpen={setOpen} />
          ))}
        </div>
      ) : (
        folders.length === 0 && (
          <div className="empty-library" role="status">
            <Mascot kind="correction" mood="calm" />
            <div>
              <h3>{t(needle ? "studio.materialsNotFound" : archive ? "studio.emptyArchive" : folderId ? "studio.emptyMaterialFolder" : "studio.firstMaterialHint")}</h3>
              {!archive && !needle && (
                <button type="button" className="empty-upload" onClick={() => setOpen({ kind: "upload" })}>
                  {t("studio.addTeachingMaterial")} <span aria-hidden>+</span>
                </button>
              )}
            </div>
          </div>
        )
      )}
      {visible.length > pageSize && <Pages page={current} pages={pages} total={visible.length} onChange={setPage} />}

      {open?.kind === "subjects" && <SubjectManager subjects={subjects} onChange={state.reload} onClose={close} />}
      {open?.kind === "upload" && (
        <UploadDialog
          subjects={subjects}
          startSubject={folder?.id}
          onClose={close}
          onSaved={(saved) => {
            close();
            show({ archive: false, query: "" });
            state.reload();
            const home = subjects.find((subject) => subject.id === saved.subjectId);
            notify(home ? t("studio.materialSavedIn", { name: home.name }) : t("studio.materialSaved"));
          }}
        />
      )}
      {open?.kind === "move" && (
        <MoveDialog
          material={open.material}
          subjects={subjects}
          onClose={close}
          onMoved={() => {
            close();
            notify(t("studio.materialMoved"));
            state.reload();
          }}
        />
      )}
      {open?.kind === "delete" && (
        <AskDelete
          title={t("studio.confirmDeleteMaterial")}
          body={
            <p>
              <strong>{open.material.title}</strong> {t("studio.materialDeleteSuffix")}
            </p>
          }
          action={t("studio.deleteMaterial")}
          onClose={close}
          onConfirm={async () => {
            const { id, version } = open.material;
            await call(api.DELETE("/api/v1/materials/{id}", { params: { path: { id }, query: { version } } }));
            notify(t("studio.materialDeleted"), "delete");
            state.reload();
          }}
        />
      )}
    </section>
  );
}

type CardProps = { material: Material; busy: boolean; onUpdate: (material: Material, patch: Parameters<typeof change>[1], message: string) => void; onOpen: (open: Open) => void };

function Card({ material, busy, onUpdate, onOpen }: CardProps) {
  const { t } = useI18n();
  const { id, title, pinned, archived, file } = material;
  const made = studios.filter(({ kind }) => material.media.includes(kind)).map(({ label }) => t(label));
  const actions = [
    {
      label: pinned ? "studio.unpin" : "studio.pin",
      Icon: pinned ? PinOffIcon : PinIcon,
      pressed: pinned,
      act: () => onUpdate(material, { pinned: !pinned }, pinned ? "studio.unpinned" : "studio.materialPinned"),
    },
    {
      label: archived ? "studio.restoreMaterial" : "studio.archiveMaterial",
      Icon: archived ? ArchiveRestoreIcon : ArchiveIcon,
      act: () => onUpdate(material, { archived: !archived }, archived ? "studio.materialRestored" : "studio.materialArchived"),
    },
    { label: "studio.moveMaterial", Icon: FolderInputIcon, act: () => onOpen({ kind: "move", material }) },
    { label: "studio.deleteMaterial", Icon: Trash2Icon, className: "material-delete", act: () => onOpen({ kind: "delete", material }) },
  ];
  return (
    <article className="material-card">
      <Link className="material-card-open" href={`/materi/${id}`}>
        <span className="material-file-icon" aria-hidden>
          <FileTextIcon size={30} />
        </span>
        <span className="material-card-label">
          <strong>{title}</strong>
          <small>{made.join(" · ") || file?.name || t("studio.materialText")}</small>
        </span>
      </Link>
      <div className="material-card-actions" role="group" aria-label={t("studio.manageNamed", { name: title })}>
        {actions.map(({ label, Icon, pressed, className, act }) => (
          <button key={label} type="button" className={className} disabled={busy} title={t(label)} aria-label={t(label)} aria-pressed={pressed} onClick={act}>
            <Icon size={20} aria-hidden />
          </button>
        ))}
      </div>
    </article>
  );
}

function Pages({ page, pages, total, onChange }: { page: number; pages: number; total: number; onChange: (page: number) => void }) {
  const { t } = useI18n();
  return (
    <nav className="material-pagination" aria-label={t("studio.materialPages")}>
      <span aria-live="polite">
        {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} {t("studio.of")} {total} {t("studio.materialsSuffix")}
      </span>
      <div>
        <button type="button" className="btn" aria-label={t("studio.previousMaterialPage")} disabled={page === 1} onClick={() => onChange(page - 1)}>
          <ChevronLeftIcon size={18} aria-hidden />
          <span>{t("studio.previous")}</span>
        </button>
        <span>
          {page} / {pages}
        </span>
        <button type="button" className="btn" aria-label={t("studio.nextMaterialPage")} disabled={page === pages} onClick={() => onChange(page + 1)}>
          <span>{t("studio.next")}</span>
          <ChevronRightIcon size={18} aria-hidden />
        </button>
      </div>
    </nav>
  );
}

function MoveDialog({ material, subjects, onClose, onMoved }: { material: Material; subjects: Subject[]; onClose: () => void; onMoved: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog title={t("studio.moveMaterial")} className="move-material" onClose={onClose}>
      <Form
        className="source-form"
        onSubmit={async (data) => {
          await change(material, { subjectId: text(data, "subjectId") || null });
          onMoved();
        }}
      >
        {({ busy, field }) => (
          <>
            <SelectField label={t("studio.subject")} name="subjectId" defaultValue={material.subjectId ?? ""} error={field("subjectId")}>
              <option value="">{t("studio.noSubject")}</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </SelectField>
            <footer className="source-actions">
              <Dismiss disabled={busy} />
              <button className="btn btn-primary" disabled={busy}>
                {t("studio.move")}
              </button>
            </footer>
          </>
        )}
      </Form>
    </Dialog>
  );
}
