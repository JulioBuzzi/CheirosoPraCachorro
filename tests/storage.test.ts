import { afterEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { storeImage } from "@/server/storage";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function withSupabase() {
  vi.stubEnv("SUPABASE_URL", "https://projeto.supabase.co/");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "chave-de-teste");
  vi.stubEnv("SUPABASE_STORAGE_BUCKET", "produtos");
  resetEnvCache();
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetEnvCache();
});

describe("upload para o Supabase Storage", () => {
  it("envia para o bucket com apikey + Authorization e devolve a URL pública", async () => {
    withSupabase();
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const url = await storeImage(new File([PNG], "foto.png", { type: "image/png" }));
    const [reqUrl, init] = fetchMock.mock.calls[0];
    expect(reqUrl).toMatch(/^https:\/\/projeto\.supabase\.co\/storage\/v1\/object\/produtos\/\d{4}-\d{2}\/[\w-]+\.png$/);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ apikey: "chave-de-teste", Authorization: "Bearer chave-de-teste", "Content-Type": "image/png", "x-upsert": "false" });
    expect(url).toMatch(/^https:\/\/projeto\.supabase\.co\/storage\/v1\/object\/public\/produtos\/\d{4}-\d{2}\/[\w-]+\.png$/);
  });

  it("explica quando o bucket não existe ou a chave é recusada", async () => {
    withSupabase();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"error":"Bucket not found"}', { status: 400 })));
    await expect(storeImage(new File([PNG], "a.png"))).rejects.toThrow(/bucket "produtos" não existe/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 403 })));
    await expect(storeImage(new File([PNG], "a.png"))).rejects.toThrow(/chave SUPABASE_SERVICE_ROLE_KEY foi recusada/);
  });

  it("recusa arquivo que não é imagem antes de enviar", async () => {
    withSupabase();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(storeImage(new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])], "x.png"))).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
