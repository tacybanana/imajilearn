"use client";

import type { Schemas } from "@imajilearn/api-client";
import { useI18n } from "@imajilearn/ui";
import { useEffect, useRef, useState } from "react";
import { sourceBlocks, type Block } from "../../../studio/source-text";

type Props = { material: Schemas["MaterialDetail"]; pages: number[]; onVisiblePage: (page: number) => void };

/** The file as it was uploaded: pictures of its pages, or its text. */
export function SourceView({ material, pages, onVisiblePage }: Props) {
  const { t } = useI18n();
  const frame = useRef<HTMLDivElement>(null);
  const shown = pages.length ? pages : Array.from({ length: material.pages }, (_, index) => index + 1);
  const paged = material.pages > 0;

  useEffect(() => {
    if (!paged || !frame.current) return;
    const elements = [...frame.current.querySelectorAll<HTMLElement>("[data-source-page]")];
    // A page counts as read once its top has passed the upper third of the screen.
    const above = new Set<HTMLElement>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) above.add(target as HTMLElement);
          else above.delete(target as HTMLElement);
        }
        const current = elements.find((element) => above.has(element));
        if (current) onVisiblePage(Number(current.dataset.sourcePage));
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [paged, pages, onVisiblePage]);

  if (paged) {
    return (
      <div className="material-source-text" ref={frame}>
        {shown.map((page) => (
          <PagePicture key={page} material={material} page={page} />
        ))}
      </div>
    );
  }
  return material.text ? (
    <div className="material-source-text">
      {sourceBlocks(material.text).map((block, index) => (
        <SourceBlock key={index} block={block} />
      ))}
    </div>
  ) : (
    <p role="status">{t("studio.noSourceText")}</p>
  );
}

function PagePicture({ material, page }: { material: Props["material"]; page: number }) {
  const { t } = useI18n();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  return (
    <div className="material-source-page" data-source-page={page}>
      {failed ? (
        <button
          type="button"
          className="btn"
          onClick={() => {
            setFailed(false);
            setAttempt(attempt + 1);
          }}
        >
          {t("studio.reloadPage")}
        </button>
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element -- a private picture from the API, already in its final size */
        <img
          className="material-pdf-preview"
          src={`/api/v1/materials/${material.id}/pages/${page}${attempt ? `?ulang=${attempt}` : ""}`}
          alt={t("studio.pageProgress", { count: page, total: material.file?.name ?? "" })}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

function SourceBlock({ block }: { block: Block }) {
  if (block.kind === "heading") {
    const Heading = `h${block.level}` as const;
    return <Heading>{block.text}</Heading>;
  }
  if (block.kind === "list") {
    const List = block.items[0]?.value === undefined ? "ul" : "ol";
    return (
      <List>
        {block.items.map((item, index) => (
          <li key={index} value={item.value}>
            {item.text}
          </li>
        ))}
      </List>
    );
  }
  return <p className={block.kind === "caption" ? "material-source-caption" : undefined}>{block.text}</p>;
}
