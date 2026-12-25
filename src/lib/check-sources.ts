import { businessTests } from "@/data/record";
import type { CheckedClaim, TestAnswer, Verdict } from "@/lib/answer-types";

const TEST_IDS = new Set(businessTests.map((t) => t.id));

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019\u2032]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/&/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export function htmlToText(html: string): string {
  return norm(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|section|article|td|th)>/gi, " ")
      .replace(/<(em|strong|b|i|span|a|sup|sub|font|u)[^>]*>/gi, "")
      .replace(/<\/(em|strong|b|i|span|a|sup|sub|font|u)>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/"/g, '"')
      .replace(/&#39;|'/g, "'")
      .replace(/</g, "<")
      .replace(/>/g, ">")
      .replace(/&#(\d+);/g, (_, n) => {
        const c = Number(n);
        return c > 31 && c < 65536 ? String.fromCharCode(c) : " ";
      })
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
        const c = parseInt(n, 16);
        return c > 31 && c < 65536 ? String.fromCharCode(c) : " ";
      }),
  );
}

export function isSafePublicHttpsUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:") return false;
  if (u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    return false;
  }
  if (host.includes(":")) return false;
  const ip = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ip) {
    const a = Number(ip[1]);
    const b = Number(ip[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      a >= 224
    ) {
      return false;
    }
  }
  return true;
}

function canonicalUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    u.hash = "";
    let s = u.toString();
    if (s.endsWith("/")) s = s.slice(0, -1);
    return s;
  } catch {
    return null;
  }
}

export function urlAllowed(raw: string, allowed: string[]): boolean {
  const c = canonicalUrl(raw);
  if (!c || !isSafePublicHttpsUrl(c)) return false;
  return allowed.some((a) => canonicalUrl(a) === c);
}

const BANNED =
  /warren would|buffett would|he would buy|he would sell|you should buy|you should sell|i recommend|buy rating|sell rating|price target/i;

export function readingAllowed(reading: string): boolean {
  const t = reading.trim();
  if (t.length < 12 || t.length > 320) return false;
  if (BANNED.test(t)) return false;
  if (/[“”"]/.test(t)) return false;
  return true;
}

function numbersIn(s: string): string[] {
  return (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])
    .map((n) => n.replace(/,/g, ""))
    .filter((n) => n.length > 1);
}

/** Every figure in the reading must already be inside the checked sentence. */
export function numbersTrackQuote(reading: string, quote: string): boolean {
  const q = numbersIn(quote);
  return numbersIn(reading).every((n) => q.includes(n));
}

export async function pageContainsQuote(url: string, quote: string): Promise<boolean> {
  if (!isSafePublicHttpsUrl(url)) return false;
  if (norm(quote).length < 40) return false;
  const ctrl = AbortSignal.timeout(8000);
  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "follow",
      signal: ctrl,
      headers: {
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1",
        "User-Agent":
          "Mozilla/5.0 (compatible; WarrenCompanion/1.0; +https://www.berkshirehathaway.com/letters/letters.html)",
      },
    });
  } catch {
    return false;
  }
  if (!res.ok) return false;
  if (!isSafePublicHttpsUrl(res.url)) return false;
  const type = (res.headers.get("content-type") ?? "").toLowerCase();
  if (
    type &&
    !type.includes("html") &&
    !type.includes("text/plain") &&
    !type.includes("xml") &&
    !type.includes("text/")
  ) {
    return false;
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > 400_000) return false;
  const raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);
  const text = type.includes("html") || raw.includes("<html") || raw.includes("<p") ? htmlToText(raw) : norm(raw);
  return text.includes(norm(quote));
}

type DraftClaim = {
  reading?: unknown;
  evidenceUrl?: unknown;
  evidenceQuote?: unknown;
};

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export async function checkClaim(
  draft: DraftClaim,
  allowedUrls: string[],
  userFacts: string,
): Promise<CheckedClaim | null> {
  const quote = asString(draft.evidenceQuote);
  const urlRaw = asString(draft.evidenceUrl);
  const readingRaw = asString(draft.reading);
  if (norm(quote).length < 40) return null;

  const fromUser = urlRaw === "user";
  if (fromUser) {
    if (!userFacts || !norm(userFacts).includes(norm(quote))) return null;
  } else {
    if (!urlAllowed(urlRaw, allowedUrls)) return null;
    const found = await pageContainsQuote(urlRaw, quote);
    if (!found) return null;
  }

  let reading: string | null = null;
  if (readingAllowed(readingRaw) && numbersTrackQuote(readingRaw, quote)) {
    reading = readingRaw;
  }

  return {
    reading,
    evidenceQuote: quote,
    evidenceUrl: fromUser ? null : urlRaw,
    fromUser,
  };
}

function asVerdict(v: unknown): Verdict {
  if (v === "meets" || v === "does-not-meet" || v === "not-established") return v;
  return "not-established";
}

const EMPTY: CheckedClaim = {
  reading: null,
  evidenceQuote: null,
  evidenceUrl: null,
  fromUser: false,
};

export async function checkTests(
  drafts: unknown,
  allowedUrls: string[],
  userFacts: string,
): Promise<TestAnswer[]> {
  const list = Array.isArray(drafts) ? drafts : [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const id = asString((item as { id?: unknown }).id);
    if (TEST_IDS.has(id) && !byId.has(id)) byId.set(id, item as Record<string, unknown>);
  }

  const out = await Promise.all(
    businessTests.map(async (test) => {
      const draft = byId.get(test.id);
      if (!draft) {
        return { id: test.id, verdict: "not-established" as const, ...EMPTY };
      }
      const verdict = asVerdict(draft.verdict);
      if (verdict === "not-established") {
        return { id: test.id, verdict, ...EMPTY };
      }
      const claim = await checkClaim(draft, allowedUrls, userFacts);
      if (!claim) {
        return { id: test.id, verdict: "not-established" as const, ...EMPTY };
      }
      return { id: test.id, verdict, ...claim };
    }),
  );
  return out;
}

export async function checkNotes(
  drafts: unknown,
  allowedUrls: string[],
  userFacts: string,
): Promise<CheckedClaim[]> {
  const list = Array.isArray(drafts) ? drafts : [];
  const notes: CheckedClaim[] = [];
  for (const item of list.slice(0, 3)) {
    if (!item || typeof item !== "object") continue;
    const claim = await checkClaim(item as DraftClaim, allowedUrls, userFacts);
    if (claim) notes.push(claim);
  }
  return notes;
}

