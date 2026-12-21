import { route, readJson } from "@/server/http/api";
import { requireUser } from "@/server/auth/current";
import { updateProfile } from "@/server/users";

export const PATCH = route(async (req) => {
  const user = await requireUser();
  return { profile: await updateProfile(user.id, await readJson(req)) };
});
