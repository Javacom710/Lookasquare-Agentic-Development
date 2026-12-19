// Founder Inbox (T22 part A): pure helpers for what Himmy drops into the swarm.
// Reference text is data, never instructions (SPEC-03 §4 rule 6); nothing here reads it.

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // matches the references bucket limit
export const USE_FOR_OPTIONS = ["style", "hook", "topic", "competitor"] as const;

export type ReferenceKind = "link" | "image" | "video" | "idea" | "social_page" | "post";
export type ReferenceStatus = "new" | "processed" | "failed" | "archived";

export interface ReferenceDraft {
  url?: string;
  file?: File | null;
  note?: string;
  useFor: string[];
}

export interface ReferenceItem {
  id: string;
  kind: ReferenceKind;
  label: string;
  note: string | null;
  useFor: string[];
  status: ReferenceStatus;
  createdAt: string;
}

const SOCIAL_HOSTS = ["instagram.com", "facebook.com", "fb.com", "youtube.com", "youtu.be", "x.com",
  "twitter.com", "linkedin.com", "tiktok.com", "threads.net", "pinterest.com"];
const POST_PATHS = /^\/(p|reel|reels|tv|watch|shorts|status|posts|videos|pin|video)(\/|$)|\/(status|posts|videos|video)\//;

/** The first http(s) link in some shared text, if any. */
export function firstUrl(text: string | null | undefined): string | null {
  const match = (text ?? "").match(/https?:\/\/[^\s<>"']+/);
  return match ? match[0].replace(/[).,;!?]+$/, "") : null;
}

export function normaliseUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** A social profile or channel is a page; a single post, reel or video is a post. */
export function classifyLink(href: string): ReferenceKind {
  const url = new URL(href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  if (!SOCIAL_HOSTS.some((social) => host === social || host.endsWith(`.${social}`))) return "link";
  if (host === "youtu.be" || POST_PATHS.test(url.pathname) || url.searchParams.has("v")) return "post";
  return "social_page";
}

export function referenceKind(draft: ReferenceDraft): ReferenceKind | null {
  if (draft.file) {
    if (draft.file.type.startsWith("image/")) return "image";
    if (draft.file.type.startsWith("video/")) return "video";
    return null;
  }
  const url = draft.url ? normaliseUrl(draft.url) : null;
  if (url) return classifyLink(url);
  return draft.note?.trim() ? "idea" : null;
}

/** Why a draft can't be saved, in plain words, or null when it can. */
export function validateDraft(draft: ReferenceDraft): string | null {
  if (draft.file) {
    if (!/^(image|video)\//.test(draft.file.type)) return "Only photos and videos can be added.";
    if (draft.file.size > MAX_UPLOAD_BYTES) return "That file is over 20 MB. Share a link to it instead.";
    return null;
  }
  if (draft.url?.trim() && !normaliseUrl(draft.url)) return "That doesn't look like a web link.";
  if ((draft.note ?? "").length > 2000) return "Keep the note under 2,000 characters.";
  return referenceKind(draft) ? null : "Add a link, a photo or video, or an idea.";
}

/** A safe Storage object name: the org's folder, the save key, and a tidy file name. */
export function storagePath(orgId: number, idempotencyKey: string, fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? "";
  const tidy = base.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
  return `${orgId}/${idempotencyKey.replace(/[^A-Za-z0-9-]/g, "")}-${tidy}`;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

export interface SharedItem {
  url: string;
  note: string;
  file: File | null;
  /** Why a shared file couldn't be kept, in plain words, or null. */
  problem: string | null;
}

const SHARE_PROBLEMS: Record<string, string> = {
  too_large: "The shared file is over 20 MB, so it wasn't added. Share a link to it instead.",
  not_media: "Only photos and videos can be added, so the shared file wasn't added.",
};

/**
 * Reads what the service worker saved from a phone "Share to Swarm" (manifest
 * share_target), then clears it so it is used once.
 */
export async function takeSharedItem(cacheStorage: Pick<CacheStorage, "open">): Promise<SharedItem | null> {
  const cache = await cacheStorage.open("share-target");
  const fieldsResponse = await cache.match("/shared/fields");
  if (!fieldsResponse) return null;
  const fields = await fieldsResponse.json() as { title?: string; text?: string; url?: string; problem?: string | null };
  const fileResponse = await cache.match("/shared/file");
  let file: File | null = null;
  if (fileResponse) {
    const blob = await fileResponse.blob();
    const name = decodeURIComponent(fileResponse.headers.get("x-file-name") ?? "shared");
    file = new File([blob], name, { type: fileResponse.headers.get("content-type") ?? blob.type });
  }
  await cache.delete("/shared/fields");
  await cache.delete("/shared/file");
  const url = fields.url?.trim() || firstUrl(fields.text) || "";
  const note = [fields.title, fields.text].map((part) => part?.trim() ?? "").filter((part) => part && part !== url).join("\n");
  const problem = fields.problem ? SHARE_PROBLEMS[fields.problem] ?? SHARE_PROBLEMS.not_media : null;
  return { url, note, file, problem };
}
