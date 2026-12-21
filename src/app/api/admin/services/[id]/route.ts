import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveService } from "@/server/admin";
import { can } from "@/server/auth/permissions";
import { prisma } from "@/lib/db";
import { forbidden } from "@/lib/errors";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("services:write");
  const id = idSchema.parse((await params).id);
  const body = (await readJson(req)) as Record<string, unknown>;
  const current = await prisma.service.findUnique({ where: { id } });
  // Funcionário edita o serviço, mas não o preço.
  if (current && !can(user.role, "prices:write") && body.priceCents !== current.priceCents) throw forbidden("Somente administradores alteram preços.");
  await saveService(body, id);
  await audit(user.id, "service.update", "Service", id, { priceCents: body.priceCents });
  return { id };
});
