import { api, call, type Schemas } from "@imajilearn/api-client";

export const loadMaterials = () => call(api.GET("/api/v1/materials")).then(({ items }) => items);
export const loadMaterial = (id: string) => call(api.GET("/api/v1/materials/{id}", { params: { path: { id } } }));
export const loadMedia = (id: string) => call(api.GET("/api/v1/media/{id}", { params: { path: { id } } }));

type Material = Schemas["Material"];
export function updateMaterial({ id, version, subjectId, pinned, archived }: Material, patch: Partial<Pick<Material, "subjectId" | "pinned" | "archived">>) {
  return call(api.PUT("/api/v1/materials/{id}", { params: { path: { id } }, body: { version, subjectId, pinned, archived, ...patch } }));
}
