import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (antigo middleware) — executado antes de cada requisição:
 * - Content-Security-Policy com nonce por requisição;
 * - headers de segurança;
 * - proteção CSRF para a API (Origin/Sec-Fetch-Site precisa ser o próprio site);
 * - redirecionamento rápido para login em áreas protegidas
 *   (a autorização real é sempre verificada no servidor, em cada página/rota).
 */
const isDev = process.env.NODE_ENV !== "production";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CSRF_EXEMPT = ["/api/webhooks/", "/api/cron/"];

function supabaseOrigin() {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : "";
  } catch {
    return "";
  }
}

export function buildCsp(nonce: string) {
  const img = ["'self'", "data:", "blob:", supabaseOrigin()].filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img}`,
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function isSameOriginRequest(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const appUrl = process.env.APP_URL;
  const allowed = new Set([req.nextUrl.origin]);
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      /* ignora */
    }
  }
  if (origin) return allowed.has(origin);
  // Sem Origin (alguns navegadores antigos): usa Sec-Fetch-Site quando disponível.
  const site = req.headers.get("sec-fetch-site");
  return site === "same-origin";
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/")) {
    if (!SAFE_METHODS.has(req.method) && !CSRF_EXEMPT.some((p) => pathname.startsWith(p)) && !isSameOriginRequest(req)) {
      return NextResponse.json({ error: "Origem não permitida." }, { status: 403 });
    }
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "no-store");
    applySecurityHeaders(res.headers);
    return res;
  }

  if ((pathname.startsWith("/admin") || pathname.startsWith("/conta")) && !req.cookies.get("cpc_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/entrar";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  applySecurityHeaders(res.headers);
  if (pathname.startsWith("/admin") || pathname.startsWith("/conta")) res.headers.set("X-Robots-Tag", "noindex");
  return res;
}

function applySecurityHeaders(h: Headers) {
  h.set("X-Content-Type-Options", "nosniff");
  h.set("X-Frame-Options", "DENY");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
  if (!isDev) h.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|illustrations/|uploads/|robots.txt|sitemap.xml).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
};
