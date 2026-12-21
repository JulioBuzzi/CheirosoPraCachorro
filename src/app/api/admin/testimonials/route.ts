import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveTestimonial } from "@/server/admin";

export const POST = route(async (req) => {
  const user = await requirePermission("testimonials:write");
  const t = await saveTestimonial(await readJson(req));
  await audit(user.id, "testimonial.create", "Testimonial", t.id);
  return { id: t.id };
});
