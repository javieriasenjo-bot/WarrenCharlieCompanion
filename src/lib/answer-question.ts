import { createServerFn } from "@tanstack/react-start";
import type { TalkHit } from "@/data/talks/types";

export type AnswerResult =
  | { ok: true; answer: string; hits: TalkHit[] }
  | { ok: false; error: string };

function suppliedHits(input: unknown): TalkHit[] | null {
  const raw = input && typeof input === "object" ? (input as { hits?: unknown }).hits : null;
  if (!Array.isArray(raw)) return null;
  const hits: TalkHit[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const hit = item as TalkHit;
    if (typeof hit.excerpt !== "string" || hit.excerpt.length < 40) continue;
    if (typeof hit.title !== "string" || typeof hit.id !== "string") continue;
    hits.push(hit);
    if (hits.length === 8) break;
  }
  return hits;
}

function parseQuestion(input: unknown): { ok: true; question: string } | { ok: false; error: string } {
  const raw = input && typeof input === "object" ? (input as { question?: unknown }).question : "";
  const question = typeof raw === "string" ? raw.trim() : "";
  if (question.length < 8) return { ok: false, error: "Ask the question in a full sentence." };
  if (question.length > 600) return { ok: false, error: "That is too long to read carefully." };
  return { ok: true, question };
}

async function askModel(question: string, hits: TalkHit[], apiKey: string): Promise<string> {
  const passages = hits
    .map((hit, i) => {
      const charlie = /charlie/i.test(hit.excerpt);
      const warren = /warren/i.test(hit.excerpt);
      const who = charlie && warren ? "Warren and Charlie" : charlie ? "Charlie" : warren ? "Warren" : "not marked";
      return `[${i + 1}] ${who} · ${hit.year || "undated"} ${hit.title}\n${hit.excerpt}`;
    })
    .join("\n\n");
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: "grok-4.5",
      temperature: 0.4,
      max_tokens: 1400,
      messages: [
        {
          role: "system",
          content: [
            "You are a well-read friend who has just looked up Warren Buffett and Charlie Munger.",
            "Write a full, warm answer, not a short summary. Several paragraphs of plain words. No headings, no bullets, no jargon.",
            "Walk through what Warren said and what Charlie said. Keep their examples, the year, and the way a later remark differed from an earlier one. Do not squeeze three remarks into one sentence.",
            "If you are not sure of their exact words, paraphrase with no quotation marks. Never stitch two of their sentences into a broken one.",
            "Do not pretend to be Warren or Charlie.",
            "Use only the numbered passages. If a point is not in them, leave it out.",
            "Do not invent a quotation. If you repeat their words, they must appear in a passage.",
            "Do not say they would buy or sell, and do not recommend a purchase or a sale.",
            "A will, an inheritance, an estate, and what someone leaves to their children are the same subject. If the passages speak to it, answer from them.",
            "Do not say they never discussed the subject when the passages are about it in other words.",
            "Only say you could not find it when none of the passages bear on the question at all.",
            "If they discussed the kind of decision but not this particular company, say they did not take up that company by name, then go straight to what they did say.",
            "Attribute a sentence to the person who says it in the passage. Do not add a famous line from memory.",
            "When the words rat poison squared appear, they are Warren's. When Charlie says rat poison, that is his line, not the squared one.",
            "Do not talk about passages, files, or sources. The reader can see those underneath.",
            "Warren Buffett died on December 1, 2026. Do not write as if he can still be asked.",
            "This is not investment advice. Do not announce that with a label. Just don't advise.",
          ].join(" "),
        },
        {
          role: "user",
          content: `Question:\n${question}\n\nPassages:\n${passages}`,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`The reading failed (${res.status}).`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return (body.choices?.[0]?.message?.content ?? "").trim();
}

export const answerQuestion = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<AnswerResult> => {
    const parsed = parseQuestion(data);
    if (!parsed.ok) return parsed;

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return { ok: false, error: "A written answer is not available right now. The files are still on the shelf." };
    }

    const { searchQuestion } = await import("@/data/talks/search");
    const hits = suppliedHits(data) ?? searchQuestion(parsed.question, 8);
    if (hits.length === 0) {
      return {
        ok: true,
        answer: "I looked through the files we have and could not find a sentence of theirs on this. I would rather say that than guess.",
        hits: [],
      };
    }

    try {
      const answer = await askModel(parsed.question, hits, apiKey);
      if (!answer) {
        return {
          ok: true,
          answer: "I found the passages, but a reading did not come back. They are below, in their words.",
          hits,
        };
      }
      return { ok: true, answer, hits };
    } catch {
      return {
        ok: true,
        answer: "I found what they wrote, but I could not shape it into a reading just now. The passages are below.",
        hits,
      };
    }
  });
