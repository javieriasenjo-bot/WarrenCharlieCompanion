import corpus from "./corpus.json";
import type { TalkDoc, TalkHit } from "@/data/talks/types";

export type { TalkHit };

const STOP = new Set([
  "that", "this", "with", "from", "what", "would", "could", "should", "about",
  "have", "they", "their", "there", "which", "when", "where", "your", "just",
  "been", "were", "will", "into", "than", "then", "them", "some", "more",
  "does", "did", "said", "says", "also", "only", "very", "much", "like",
  "such", "each", "other", "these", "those", "because", "while", "after",
  "before", "over", "under", "how", "the", "and", "for", "you", "are", "was",
  "not", "but", "his", "her", "she", "him", "our", "out", "who", "why", "can",
  "all", "any", "one", "has", "had", "its", "it's", "i'm", "thinking",
  "example", "warren", "buffett", "charlie", "munger", "say", "asking",
]);

type Shelf = {
  docs: TalkDoc[];
  postings: Map<string, number[]>;
};

const g = globalThis as { __wcShelf?: Shelf };

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
}

function wordsOf(query: string): string[] {
  return [...new Set(tokenize(query).filter((word) => !STOP.has(word)))].slice(0, 8);
}

function boundary(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) return true;
  const code = text.charCodeAt(index);
  const digit = code >= 48 && code <= 57;
  const letter = code >= 97 && code <= 122;
  return !digit && !letter;
}

function shelf(): Shelf {
  if (g.__wcShelf) return g.__wcShelf;
  const docs = corpus as TalkDoc[];
  const postings = new Map<string, number[]>();
  for (let i = 0; i < docs.length; i++) {
    const seen = new Set<string>();
    const words = tokenize(`${docs[i].title} ${docs[i].text}`);
    for (const word of words) {
      if (STOP.has(word) || seen.has(word)) continue;
      seen.add(word);
      const list = postings.get(word);
      if (list) list.push(i);
      else postings.set(word, [i]);
    }
  }
  g.__wcShelf = { docs, postings };
  return g.__wcShelf;
}

function windowAt(text: string, start: number): string {
  const len = 1200;
  let a = Math.max(0, start);
  let b = Math.min(text.length, a + len);
  if (a > 0) {
    const space = text.indexOf(" ", a);
    if (space !== -1 && space < a + 48) a = space + 1;
  }
  if (b < text.length) {
    const space = text.lastIndexOf(" ", b);
    if (space > a + 80) b = space;
  }
  return text
    .slice(a, b)
    .replace(/!\[[^\]]*]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/#{1,6}\s+/g, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function excerptAround(text: string, words: string[], rarest: string): { excerpt: string; score: number } {
  const hay = text.toLowerCase();
  const anchor = rarest && hay.includes(rarest) ? rarest : words[0];
  if (!anchor) return { excerpt: windowAt(text, 0), score: 0 };
  let from = 0;
  let bestAt = 0;
  let best = 0;
  for (let n = 0; n < 40; n++) {
    const at = hay.indexOf(anchor, from);
    if (at < 0) break;
    if (!boundary(hay, at - 1) || !boundary(hay, at + anchor.length)) {
      from = at + 1;
      continue;
    }
    const slice = hay.slice(Math.max(0, at - 200), Math.min(hay.length, at + 780));
    let score = 0;
    for (const word of words) {
      if (slice.includes(word)) score += 1;
    }
    if (slice.includes("charlie")) score += 0.6;
    if (score > best) {
      best = score;
      bestAt = Math.max(0, at - 80);
    }
    from = at + anchor.length;
  }
  return { excerpt: windowAt(text, bestAt), score: best };
}

export function searchCorpus(query: string, limit = 8): TalkHit[] {
  const { docs, postings } = shelf();
  const words = wordsOf(query);
  if (words.length === 0) return [];
  const scores = new Map<number, number>();
  const nDocs = docs.length;
  const expanded = words
    .map((word) => {
      const forms = [word];
      if (word.length > 4 && word.endsWith("s") && postings.has(word.slice(0, -1))) forms.push(word.slice(0, -1));
      if (!word.endsWith("s") && postings.has(`${word}s`)) forms.push(`${word}s`);
      const ids = new Set<number>();
      for (const form of forms) for (const id of postings.get(form) ?? []) ids.add(id);
      const list = [...ids];
      const anchor = [...forms].sort(
        (a, b) => (postings.get(a)?.length ?? 1e9) - (postings.get(b)?.length ?? 1e9),
      )[0];
      return { word: anchor ?? word, forms, list };
    })
    .filter((row) => row.list.length > 0);
  const rare = expanded.filter((row) => row.list.length <= 400);
  const use = rare.length > 0 ? rare : expanded;
  let rarest = use[0]?.word ?? words[0];
  let rarestN = use[0]?.list.length ?? nDocs;
  const needles = new Set<string>();
  for (const row of use) {
    for (const form of row.forms) needles.add(form);
    if (row.list.length < rarestN) {
      rarest = row.word;
      rarestN = row.list.length;
    }
    const weight = Math.log((nDocs + 1) / row.list.length) + 1;
    for (const id of row.list) scores.set(id, (scores.get(id) ?? 0) + weight);
  }
  const windowWords = [...needles];
  const ranked = [...scores.entries()]
    .map(([id, score]) => {
      const doc = docs[id];
      const adjusted = doc?.kind === "caption" ? score * 0.4 : score;
      return [id, adjusted] as const;
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24);

  const found: { hit: TalkHit; score: number }[] = [];
  const seen = new Set<string>();
  for (const [id] of ranked) {
    const doc = docs[id];
    if (!doc) continue;
    const picked = excerptAround(doc.text, windowWords, rarest);
    let excerpt = picked.excerpt;
    if (excerpt.toLowerCase().startsWith(doc.title.toLowerCase())) {
      excerpt = excerpt.slice(doc.title.length).trim();
    }
    if (excerpt.length < 80 || seen.has(excerpt)) continue;
    seen.add(excerpt);
    const score = picked.score - (doc.kind === "caption" ? 0.4 : 0);
    found.push({
      score,
      hit: {
        id: doc.id,
        title: doc.title,
        year: doc.year,
        kind: doc.kind,
        sourceUrl: doc.sourceUrl,
        watchUrl: doc.watchUrl,
        excerpt,
      },
    });
  }
  found.sort((a, b) => b.score - a.score || b.hit.year - a.hit.year);
  return found.slice(0, limit).map((row) => row.hit);
}

const THEMES: { test: RegExp; queries: string[] }[] = [
  {
    test: /\b(inherit|inheritance|estate|bequest|children|kids|family|will)\b/i,
    queries: ["inheritance tax", "estate tax", "ruined by money"],
  },
  {
    test: /\b(buy|buying|stock|shares|invest|nike|brand|business|company)\b/i,
    queries: ["wonderful company at a fair price", "consumer franchise"],
  },
];

export function searchQuestion(question: string, limit = 8): TalkHit[] {
  const themed: string[] = [];
  for (const theme of THEMES) {
    if (theme.test.test(question)) themed.push(...theme.queries);
  }
  const fromTheme = themed.flatMap((query) => searchCorpus(query, 3));
  const fromQuestion = searchCorpus(question, limit);
  const merged: TalkHit[] = [];
  const seen = new Set<string>();
  const rows = themed.length > 0 ? [fromTheme, fromQuestion] : [fromQuestion];
  const longest = Math.max(...rows.map((row) => row.length), 0);
  for (let i = 0; i < longest; i++) {
    for (const row of rows) {
      const hit = row[i];
      if (!hit || seen.has(hit.id)) continue;
      seen.add(hit.id);
      merged.push(hit);
      if (merged.length === limit) return merged;
    }
  }
  return merged;
}

export function searchNear(topic: string, marker: string, limit = 2): TalkHit[] {
  const { docs, postings } = shelf();
  const word = topic.toLowerCase();
  const forms = [word];
  if (word.length > 4 && word.endsWith("s") && postings.has(word.slice(0, -1))) forms.push(word.slice(0, -1));
  if (!word.endsWith("s") && postings.has(`${word}s`)) forms.push(`${word}s`);
  const ids = new Set<number>();
  for (const form of forms) for (const id of postings.get(form) ?? []) ids.add(id);
  const found: TalkHit[] = [];
  for (const id of ids) {
    const doc = docs[id];
    if (!doc) continue;
    const picked = excerptAround(doc.text, [...forms, marker], forms[forms.length - 1] ?? word);
    const excerpt = picked.excerpt;
    const hay = excerpt.toLowerCase();
    if (!hay.includes(marker) || !forms.some((form) => hay.includes(form))) continue;
    found.push({
      id: doc.id,
      title: doc.title,
      year: doc.year,
      kind: doc.kind,
      sourceUrl: doc.sourceUrl,
      watchUrl: doc.watchUrl,
      excerpt,
    });
  }
  found.sort((a, b) => Number(a.kind === "caption") - Number(b.kind === "caption") || b.year - a.year);
  const plain = found.filter((hit) => hit.kind !== "caption");
  return (plain.length > 0 ? plain : found).slice(0, limit);
}

export function searchMany(queries: string[], limit = 6): TalkHit[] {
  const lists = queries
    .map((query) => query.trim())
    .filter((query) => query.length >= 3)
    .slice(0, 6)
    .map((query, index) => (index === 0 ? searchQuestion(query, limit) : searchCorpus(query, 3)));
  const merged: TalkHit[] = [];
  const seen = new Set<string>();
  const longest = Math.max(...lists.map((list) => list.length), 0);
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const hit = list[i];
      if (!hit || seen.has(hit.id)) continue;
      seen.add(hit.id);
      merged.push(hit);
      if (merged.length === limit) break;
    }
    if (merged.length === limit) break;
  }
  const kept = merged.some((hit) => hit.kind !== "caption")
    ? merged.filter((hit) => hit.kind !== "caption")
    : merged;
  const topic = wordsOf(queries[0] ?? "")[0];
  if (topic && !kept.some((hit) => /charlie/i.test(hit.excerpt))) {
    for (const hit of searchNear(topic, "charlie", 2)) {
      if (kept.some((row) => row.id === hit.id)) continue;
      kept.unshift(hit);
    }
  }
  return kept.slice(0, limit);
}
