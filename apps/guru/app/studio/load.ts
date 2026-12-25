import { api, call } from "@imajilearn/api-client";

export const loadMaterials = () => call(api.GET("/api/v1/materials")).then(({ items }) => items);
export const loadMaterial = (id: string) => call(api.GET("/api/v1/materials/{id}", { params: { path: { id } } }));
export const loadMedia = (id: string) => call(api.GET("/api/v1/media/{id}", { params: { path: { id } } }));
