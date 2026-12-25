import { createServerFn } from "@tanstack/react-start";
import type { TalkHit } from "@/data/talks/types";

export type TalkSearchResult =
  | { ok: true; hits: TalkHit[] }
  | { ok: false; error: string };

export const searchTalks = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<TalkSearchResult> => {
    const raw = data && typeof data === "object" ? (data as { query?: unknown; limit?: unknown }) : {};
    const query = typeof raw.query === "string" ? raw.query.trim() : "";
    const limit = typeof raw.limit === "number" && Number.isFinite(raw.limit)
      ? Math.max(1, Math.min(8, Math.floor(raw.limit)))
      : 4;
    if (query.length < 3) return { ok: true, hits: [] };
    if (query.length > 400) return { ok: false, error: "That search is too long." };
    const { searchCorpus } = await import("@/data/talks/search");
    return { ok: true, hits: searchCorpus(query, limit) };
  });
