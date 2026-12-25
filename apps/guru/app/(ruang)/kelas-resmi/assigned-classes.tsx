"use client";

import { api, call } from "@imajilearn/api-client";
import { Ready, asApiError, useLoad } from "@imajilearn/ui";
import { ClassEntries, ClassSelect, StudentTable, schoolYear } from "@imajilearn/ui/official";
import { useRouter, useSearchParams } from "next/navigation";

function Assigned({ id }: { id: string }) {
  const state = useLoad(id, () => call(api.GET("/api/v1/school/classes/{id}", { params: { path: { id } } })));
  return (
    <Ready state={state}>
      {(detail) => (
        <>
          <section className="card stack">
            <h2>{detail.name}</h2>
            <p className="muted">{schoolYear(detail.academicYear)}</p>
          </section>
          <section className="card stack">
            <h2>Siswa</h2>
            <StudentTable roster={detail.roster} />
          </section>
          <ClassEntries detail={detail} editable reload={state.reload} />
        </>
      )}
    </Ready>
  );
}

/** The official classes a teacher is assigned to. A teacher who only has a lesson uses the attendance page instead. */
export function AssignedClasses() {
  const router = useRouter();
  const wanted = useSearchParams().get("kelas");
  const state = useLoad("assigned classes", () =>
    call(api.GET("/api/v1/school/classes")).then(
      ({ items }) => items.filter((item) => item.access === "full"),
      (error: unknown) => {
        if (asApiError(error).status === 404) return [];
        throw error;
      },
    ),
  );
  return (
    <Ready state={state}>
      {(items) => {
        const current = items.find((item) => item.id === wanted) ?? items[0];
        if (!current) return <p className="state">Belum ada kelas yang ditugaskan kepadamu.</p>;
        return (
          <>
            <ClassSelect items={items} value={current.id} onChange={(id) => router.replace(`/kelas-resmi?kelas=${id}`, { scroll: false })} />
            <Assigned key={current.id} id={current.id} />
          </>
        );
      }}
    </Ready>
  );
}
