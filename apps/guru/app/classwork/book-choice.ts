"use client";

import { api, call } from "@imajilearn/api-client";
import { useLoad } from "@imajilearn/ui";
import { useState } from "react";
import { loadClassrooms, loadSubjects, useToday } from "./shell";
import { termOf, type Semester } from "./term";

export type BookStart = { classId?: string; subjectId?: string; semester?: Semester };
export type BookPath = { id: string; subjectId: string; semester: Semester };

const loadChoices = async () => {
  const [classrooms, subjects] = await Promise.all([loadClassrooms(), loadSubjects()]);
  return { classrooms, subjects };
};

/** Which gradebook is open. Falls back to the first class and subject when the address names none that exists. */
export function useBookChoice(start: BookStart) {
  const today = useToday();
  const choices = useLoad("choices", loadChoices);
  const [classId, setClassId] = useState(start.classId);
  const [subjectId, setSubjectId] = useState(start.subjectId);
  const [semester, setSemester] = useState(start.semester ?? termOf(today).semester);
  const { classrooms = [], subjects = [] } = choices.data ?? {};
  const classroom = classrooms.find((item) => item.id === classId) ?? classrooms[0];
  const subject = subjects.find((item) => item.id === subjectId) ?? subjects[0];
  const path: BookPath | undefined = classroom && subject ? { id: classroom.id, subjectId: subject.id, semester } : undefined;
  const query = path ? new URLSearchParams({ kelas: path.id, mapel: path.subjectId, semester: String(semester) }).toString() : null;
  const book = useLoad(query, () => call(api.GET("/api/v1/classrooms/{id}/gradebooks/{semester}/{subjectId}", { params: { path: path! } })));
  return { choices, classrooms, subjects, classroom, subject, semester, path, query, book, setClassId, setSubjectId, setSemester };
}
