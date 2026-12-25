import { createServerFn } from "@tanstack/react-start";
import type { TalkHit } from "@/data/talks/types";

export type TalkSearchResult =
  | { ok: true; hits: TalkHit[] }
  | { ok: false; error: string };

async function phrasesFor(question: string, apiKey: string): Promise<string[]> {
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      model: "grok-4.5",
      temperature: 0,
      max_tokens: 120,
      messages: [
        {
          role: "system",
          content:
            'Return JSON only: {"phrases":["..."]}. Four short phrases, two to six words, that would find Warren Buffett or Charlie Munger on this question in a shareholder letter or a meeting. Use their vocabulary. If a company or a person is named, include that name as one phrase. Do not answer the question.',
        },
        { role: "user", content: question },
      ],
    }),
  });
  if (!res.ok) return [];
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content ?? "";
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return [];
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as { phrases?: unknown };
    if (!Array.isArray(parsed.phrases)) return [];
    return parsed.phrases
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length >= 3 && item.length <= 80)
      .slice(0, 4);
  } catch {
    return [];
  }
}

export const searchTalks = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<TalkSearchResult> => {
    const raw = data && typeof data === "object" ? (data as { query?: unknown; limit?: unknown }) : {};
    const query = typeof raw.query === "string" ? raw.query.trim() : "";
    const limit = typeof raw.limit === "number" && Number.isFinite(raw.limit)
      ? Math.max(1, Math.min(8, Math.floor(raw.limit)))
      : 6;
    if (query.length < 3) return { ok: true, hits: [] };
    if (query.length > 600) return { ok: false, error: "That search is too long." };
    const { searchMany } = await import("@/data/talks/search");
    const apiKey = process.env.XAI_API_KEY;
    const phrases = apiKey ? await phrasesFor(query, apiKey).catch(() => []) : [];
    return { ok: true, hits: searchMany([query, ...phrases], limit) };
  });