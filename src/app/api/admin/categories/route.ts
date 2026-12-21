import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveCategory } from "@/server/catalog";

export const POST = route(async (req) => {
  const user = await requirePermission("categories:write");
  const c = await saveCategory(await readJson(req));
  await audit(user.id, "category.create", "Category", c!.id);
  return { id: c!.id };
});
