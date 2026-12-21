import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveTestimonial } from "@/server/admin";
import { prisma } from "@/lib/db";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("testimonials:write");
  const id = idSchema.parse((await params).id);
  await saveTestimonial(await readJson(req), id);
  await audit(user.id, "testimonial.update", "Testimonial", id);
  return { id };
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requirePermission("testimonials:write");
  const id = idSchema.parse((await params).id);
  await prisma.testimonial.deleteMany({ where: { id } });
  await audit(user.id, "testimonial.delete", "Testimonial", id);
  return { ok: true };
});
