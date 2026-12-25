import { api, call } from "@imajilearn/api-client";
import { useLoad } from "@imajilearn/ui";

export type Teacher = { id: string; name: string };

export const useTeachers = () =>
  useLoad<Teacher[]>("teachers", () => call(api.GET("/api/v1/school/members")).then(({ items }) => items.filter((member) => member.role === "TEACHER")));
