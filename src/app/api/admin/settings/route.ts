import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { updateSettings } from "@/server/settings";

export const PUT = route(async (req) => {
  const user = await requirePermission("settings:write");
  const body = (await readJson(req)) as Record<string, unknown>;
  const s = await updateSettings(body);
  await audit(user.id, "settings.update", "Setting", null, { keys: Object.keys(body) });
  return s;
});
