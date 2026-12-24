import type { NextConfig } from "next";

// Images uploaded to Supabase Storage are served from the project's own host.
const supabaseHost = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;

const nextConfig: NextConfig = {
  // lets a phone on the same Wi-Fi open the dev site by this computer's address (e.g. 192.168.0.28:3000)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
  images: {
    // Serve images as uploaded: Vercel's resizing is quota-limited and returns 402 once the limit is hit.
    // Uploads are already shrunk in the browser (lib/compress-image.ts).
    unoptimized: true,
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
