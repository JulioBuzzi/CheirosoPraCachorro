import { route } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { MAX_UPLOAD_BYTES, storeImage } from "@/server/storage";
import { badRequest, HttpError } from "@/lib/errors";
import { enforce } from "@/server/ratelimit";
import { audit } from "@/server/audit";

export const POST = route(async (req) => {
  const user = await requirePermission("uploads:write");
  await enforce(`upload:${user.id}`, 30, 600);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD_BYTES + 10_000) throw new HttpError(413, "Imagem muito grande (máximo 2 MB).");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw badRequest("Envie um arquivo.");
  const url = await storeImage(file);
  await audit(user.id, "upload.image", "Upload", null, { url });
  return { url };
});
