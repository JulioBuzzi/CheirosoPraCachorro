import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
if (process.env.SUPABASE_URL) {
  const u = new URL(process.env.SUPABASE_URL);
  remotePatterns.push({ protocol: "https", hostname: u.hostname, pathname: "/storage/v1/object/public/**" });
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: { remotePatterns, formats: ["image/avif", "image/webp"] },
  serverExternalPackages: ["@node-rs/argon2"],
  experimental: { serverActions: { bodySizeLimit: "1mb" } },
};

export default nextConfig;
