import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveService } from "@/server/admin";

export const POST = route(async (req) => {
  const user = await requirePermission("services:write");
  const s = await saveService(await readJson(req));
  await audit(user.id, "service.create", "Service", s.id);
  return { id: s.id };
});
