import { ApiError, api, call } from "@imajilearn/api-client";
import { useLoad } from "@imajilearn/ui";

/** The school of this account, or null for a teacher who works on their own. */
export async function loadMySchool() {
  try {
    return await call(api.GET("/api/v1/school"));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export const useMySchool = () => useLoad("my school", loadMySchool);
