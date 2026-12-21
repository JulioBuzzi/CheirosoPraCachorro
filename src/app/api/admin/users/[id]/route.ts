import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { updateUserAccess } from "@/server/admin";

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("users:manage");
  const id = idSchema.parse((await params).id);
  const body = await readJson(req);
  const u = await updateUserAccess(id, body, user.id);
  await audit(user.id, "user.update_access", "User", id, body as Record<string, unknown>);
  return u;
});
