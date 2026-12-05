export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_PREFIXES = ["image/", "video/", "audio/", "text/plain"];
const ALLOWED_EXACT = new Set([
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/photoshop",
  "image/vnd.adobe.photoshop",
]);

/** Returns a friendly error message, or null when the file is fine to upload. */
export function validateAttachment(file: Pick<File, "name" | "size" | "type">): string | null {
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > MAX_ATTACHMENT_BYTES) return `${file.name} is over the 50 MB limit.`;
  const type = file.type;
  const ok =
    ALLOWED_PREFIXES.some((p) => type.startsWith(p)) ||
    ALLOWED_EXACT.has(type) ||
    type.startsWith("application/vnd.openxmlformats-officedocument.") ||
    /\.(psd|ai|zip|pdf|docx?|xlsx?|pptx?)$/i.test(file.name);
  return ok ? null : `${file.name}: that file type isn't supported (images, video, audio, PDF, Office files and zips are).`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Storage-safe file name: keeps the extension, drops anything exotic. */
export function safeFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^\w.\- ]+/g, "").trim().replace(/\s+/g, "-");
  return cleaned.slice(-80) || "file";
}

export type LinkKind = { kind: "drive" | "youtube" | "instagram" | "link"; label: string };

export function classifyLink(url: string): LinkKind {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return { kind: "link", label: "Link" };
  }
  if (host.endsWith("drive.google.com") || host.endsWith("docs.google.com")) return { kind: "drive", label: "Google Drive" };
  if (host.endsWith("youtube.com") || host === "youtu.be") return { kind: "youtube", label: "YouTube" };
  if (host.endsWith("instagram.com")) return { kind: "instagram", label: "Instagram" };
  return { kind: "link", label: host || "Link" };
}

/** Only http(s) links are allowed, so a pasted `javascript:` URL can never become a clickable link. */
export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
