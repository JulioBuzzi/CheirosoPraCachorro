import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { createStaffUser } from "@/server/users";

export const POST = route(async (req) => {
  const user = await requirePermission("users:manage");
  const u = await createStaffUser(await readJson(req));
  await audit(user.id, "user.create_staff", "User", u.id, { role: u.role });
  return { id: u.id };
});
