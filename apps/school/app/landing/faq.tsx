"use client";

import { MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { questions, topics } from "./content";

export function Faq() {
  const [topic, setTopic] = useState<string>("Semua");
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = questions.filter((item) => (topic === "Semua" || item.topic === topic) && words.every((word) => `${item.ask} ${item.answer}`.toLowerCase().includes(word)));
  return (
    <>
      <div className="faq-side">
        <span className="tag">FAQ</span>
        <h2 id="faq-title">Pertanyaan dan jawaban.</h2>
        <p>Cari jawaban atau pilih topik.</p>
        <label>
          <MagnifyingGlassIcon size={16} aria-hidden />
          <input type="search" placeholder="Cari pertanyaan" aria-label="Cari pertanyaan" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <small role="status">{found.length} pertanyaan</small>
      </div>
      <div>
        <div className="faq-topics" role="group" aria-label="Topik">
          {["Semua", ...topics].map((name) => (
            <button key={name} type="button" aria-pressed={name === topic} onClick={() => setTopic(name)}>
              {name}
            </button>
          ))}
        </div>
        <div className="faq-list">
          {found.map(({ ask, answer }) => (
            <details key={ask}>
              <summary>
                {ask}
                <span>
                  <PlusIcon size={12} weight="bold" aria-hidden />
                </span>
              </summary>
              <p>{answer}</p>
            </details>
          ))}
          {!found.length && <p className="faq-none">Tidak ada pertanyaan yang cocok. Coba kata lain atau pilih Semua.</p>}
        </div>
      </div>
    </>
  );
}
