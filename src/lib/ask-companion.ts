import { createServerFn } from "@tanstack/react-start";
import { businessTests, passages } from "@/data/record";
import type { CompanionResult } from "@/lib/answer-types";
import { checkNotes, checkTests } from "@/lib/check-sources";

type AskPayload = {
  mode: "market" | "business";
  question: string;
  company: string;
  ticker: string;
  userFacts: string;
};

function parsePayload(input: unknown): { ok: true; data: AskPayload } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Missing question." };
  const raw = input as Record<string, unknown>;
  const mode = raw.mode === "business" ? "business" : raw.mode === "market" ? "market" : null;
  if (!mode) return { ok: false, error: "Choose a market question or a business." };
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  const company = typeof raw.company === "string" ? raw.company.trim() : "";
  const ticker = typeof raw.ticker === "string" ? raw.ticker.trim().toUpperCase() : "";
  const userFacts = typeof raw.userFacts === "string" ? raw.userFacts.trim() : "";
  if (question.length > 2000 || company.length > 120 || userFacts.length > 4000) {
    return { ok: false, error: "That is too long to check carefully." };
  }
  if (ticker && !/^[A-Z][A-Z0-9.\-]{0,7}$/.test(ticker)) {
    return { ok: false, error: "Ticker should look like a stock symbol." };
  }
  if (mode === "business" && company.length < 2) {
    return { ok: false, error: "Name the company." };
  }
  if (mode === "market" && question.length < 8) {
    return { ok: false, error: "Ask a full question." };
  }
  if (mode === "business" && question.length > 0 && question.length < 8) {
    return { ok: false, error: "The extra question is too short." };
  }
  return { ok: true, data: { mode, question, company, ticker, userFacts } };
}

function canonBlock(): string {
  return passages
    .map((p) => {
      const lines = p.quotes.map((q) => `- ${q}`).join("\n");
      return `SOURCE ${p.id} (${p.source}, ${p.url})\nNOTE ${p.note}\nQUOTES\n${lines}`;
    })
    .join("\n\n");
}

function testsBlock(): string {
  return businessTests
    .map((t) => `- id ${t.id}: ${t.title}. Printed test: ${t.criterion} (${t.printedIn}).`)
    .join("\n");
}

function buildInstructions(): string {
  return [
    "You are the clerk for Warren Companion. You do not role-play as Warren Buffett.",
    "Berkshire Hathaway announced on December 1, 2026 that Warren E. Buffett, its chairman emeritus, had died at 96. Do not write as if he is alive. Do not invent a reaction he did not publish.",
    "You may state a fact about a company or a market only when that fact is a contiguous sentence you found with web_search in this turn, or a contiguous sentence inside the user's facts.",
    "If you cannot find it, the verdict is not-established and the quote is empty. Never estimate a number. Never fill a gap.",
    "Do not quote Buffett. The app prints his sentences itself. Your reading must not contain quotation marks.",
    "Do not say he would buy or sell, and do not recommend buying or selling. A verdict of meets means the checked sentence is consistent with the printed test. It is not advice.",
    "The 1989 size hurdle (at least $10 million of after-tax earnings) was for Berkshire's own purchases. Do not score it.",
    "Prefer a primary page: the company's own site, its annual report, or an SEC filing on sec.gov. The evidenceQuote must be copied from that page, at least 40 characters, contiguous, with no ellipsis you added.",
    "If the user supplied facts and you use them, evidenceUrl must be the exact word user, and evidenceQuote must be copied from those facts.",
    "Return JSON only. No markdown.",
  ].join("\n");
}

function buildInput(data: AskPayload): string {
  const ask =
    data.mode === "business"
      ? [
          `MODE business`,
          `COMPANY ${data.company}`,
          data.ticker ? `TICKER ${data.ticker}` : `TICKER none`,
          `QUESTION ${data.question || "Apply the five printed tests. Leave a test blank when a source does not settle it."}`,
          `USER FACTS ${data.userFacts || "none"}`,
          `Score every test id exactly once: simple, earning-power, returns-debt, management, price.`,
          `caseNotes may be empty. Use a case note only for a separate point the user asked that is not one of the five tests.`,
        ].join("\n")
      : [
          `MODE market`,
          `QUESTION ${data.question}`,
          `USER FACTS ${data.userFacts || "none"}`,
          `tests must be an empty array.`,
          `Add a case note only when a web page or the user facts states a fact the question needs. If the letters alone answer it, return no case notes. Do not restate the letters.`,
        ].join("\n");

  return [
    ask,
    "",
    "TESTS",
    testsBlock(),
    "",
    "CHECKED RECORD (do not add to it)",
    canonBlock(),
    "",
    `JSON shape: {"tests":[{"id":"","verdict":"meets|does-not-meet|not-established","reading":"","evidenceUrl":"","evidenceQuote":""}],"caseNotes":[{"reading":"","evidenceUrl":"","evidenceQuote":""}]}`,
  ].join("\n");
}

type ResponseBody = {
  status?: string;
  error?: { message?: string } | null;
  output?: Array<{
    type?: string;
    role?: string;
    action?: { sources?: Array<{ url?: string }> };
    content?: Array<{ type?: string; text?: string; annotations?: Array<{ url?: string }> }>;
  }>;
};

function collect(body: ResponseBody): { text: string; urls: string[] } {
  const urls: string[] = [];
  const texts: string[] = [];
  for (const item of body.output ?? []) {
    if (item.type === "web_search_call") {
      for (const src of item.action?.sources ?? []) {
        if (src.url) urls.push(src.url);
      }
    }
    if (item.type === "message" && item.role === "assistant") {
      for (const part of item.content ?? []) {
        if (part.text) texts.push(part.text);
        for (const ann of part.annotations ?? []) {
          if (ann.url) urls.push(ann.url);
        }
      }
    }
  }
  return { text: texts.join("\n"), urls };
}

function parseJson(text: string): { tests?: unknown; caseNotes?: unknown } | null {
  const trimmed = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(trimmed.slice(start, end + 1)) as { tests?: unknown; caseNotes?: unknown };
    if (!value || typeof value !== "object") return null;
    return value;
  } catch {
    return null;
  }
}

async function callModel(data: AskPayload, apiKey: string): Promise<{ text: string; urls: string[] }> {
  const res = await fetch("https://api.x.ai/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(55_000),
    body: JSON.stringify({
      model: "grok-4.5",
      instructions: buildInstructions(),
      input: [{ role: "user", content: buildInput(data) }],
      tools: [{ type: "web_search" }],
      max_output_tokens: 1800,
      max_tool_calls: 4,
      temperature: 0,
    }),
  });
  if (!res.ok) {
    throw new Error(`The source check failed (${res.status}).`);
  }
  const body = (await res.json()) as ResponseBody;
  if (body.error?.message) throw new Error(body.error.message);
  return collect(body);
}

export const askCompanion = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }): Promise<CompanionResult> => {
    const parsed = parsePayload(data);
    if (!parsed.ok) return { ok: false, error: parsed.error };

    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return {
        ok: false,
        error: "Live pages cannot be opened in this environment. The letters on the shelf are still the checked record.",
      };
    }

    let text = "";
    let urls: string[] = [];
    try {
      const called = await callModel(parsed.data, apiKey);
      text = called.text;
      urls = called.urls;
    } catch (err) {
      const message = err instanceof Error ? err.message : "The source check failed.";
      return { ok: false, error: message };
    }

    const json = parseJson(text);
    if (!json) {
      return {
        ok: false,
        error: "No checkable answer came back. Nothing has been filled in.",
      };
    }

    const tests =
      parsed.data.mode === "business"
        ? await checkTests(json.tests, urls, parsed.data.userFacts)
        : [];
    const caseNotes = await checkNotes(json.caseNotes, urls, parsed.data.userFacts);
    const pagesOpened = [
      ...new Set(
        [...tests, ...caseNotes]
          .map((item) => item.evidenceUrl)
          .filter((url): url is string => Boolean(url)),
      ),
    ];

    return {
      ok: true,
      mode: parsed.data.mode,
      tests,
      caseNotes,
      pagesOpened,
    };
  });
