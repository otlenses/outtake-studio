/**
 * Turns a pasted video link into something an <iframe> can actually play.
 * Share/watch pages (vimeo.com/123, youtube.com/watch?v=…, youtu.be/…) refuse to be framed,
 * so they are rewritten to the player/embed form. Anything unrecognised is returned unchanged.
 */
export function toEmbedUrl(input: string): string {
  const raw = (input ?? "").trim();
  if (!raw) return "";

  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return raw;
  }
  const host = url.hostname.replace(/^www\./, "");

  // Vimeo: vimeo.com/123, vimeo.com/videos/123, vimeo.com/123/<hash> (unlisted), already-correct player URLs
  if (host === "player.vimeo.com") return url.toString();
  if (host === "vimeo.com") {
    const parts = url.pathname.split("/").filter(Boolean).filter((p) => p !== "videos");
    const id = parts.find((p) => /^\d+$/.test(p));
    if (id) {
      const hash = url.searchParams.get("h") ?? parts.find((p) => p !== id && /^[a-z0-9]+$/i.test(p));
      return `https://player.vimeo.com/video/${id}${hash ? `?h=${hash}` : ""}`;
    }
    return raw;
  }

  // YouTube: watch?v=, youtu.be/, shorts/, live/, embed/
  let ytId: string | null = null;
  if (host === "youtu.be") ytId = url.pathname.split("/").filter(Boolean)[0] ?? null;
  else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") ytId = url.searchParams.get("v");
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/);
      if (m) ytId = m[1];
    }
  }
  if (ytId) return `https://www.youtube.com/embed/${ytId}`;

  return raw;
}
