import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { deleteCategory, saveCategory } from "@/server/catalog";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("categories:write");
  const id = idSchema.parse((await params).id);
  await saveCategory(await readJson(req), id);
  await audit(user.id, "category.update", "Category", id);
  return { id };
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requirePermission("categories:write");
  const id = idSchema.parse((await params).id);
  await deleteCategory(id);
  await audit(user.id, "category.delete", "Category", id);
  return { ok: true };
});
