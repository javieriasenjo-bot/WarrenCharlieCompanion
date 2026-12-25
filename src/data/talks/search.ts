import corpus from "./corpus.json";
import type { TalkDoc, TalkHit } from "@/data/talks/types";

export type { TalkHit };

const STOP = new Set([
  "that", "this", "with", "from", "what", "would", "about", "have", "they", "their",
  "there", "which", "when", "your", "just", "been", "were", "will", "into", "than",
  "then", "them", "some", "more", "does", "did", "said", "says", "buffett", "warren",
  "berkshire", "meeting", "letters", "letter", "company", "business", "stock",
]);

function wordsOf(query: string): string[] {
  const found = query.toLowerCase().match(/[a-z0-9]{4,}/g) ?? [];
  return [...new Set(found.filter((word) => !STOP.has(word)))].slice(0, 10);
}

function windowAt(text: string, start: number): string {
  const len = 480;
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

export function searchCorpus(query: string, limit = 4): TalkHit[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  const need = Math.min(2, words.length);
  const hits: { hit: TalkHit; score: number }[] = [];
  const docs = corpus as TalkDoc[];

  for (const doc of docs) {
    const hay = doc.text.toLowerCase();
    let bestAt = -1;
    let bestScore = 0;
    const step = 320;
    const span = 480;
    for (let i = 0; i < hay.length; i += step) {
      const slice = hay.slice(i, i + span);
      let score = 0;
      let matched = 0;
      for (const word of words) {
        let n = 0;
        let from = 0;
        while (from < slice.length) {
          const at = slice.indexOf(word, from);
          if (at === -1) break;
          n += 1;
          from = at + word.length;
          if (n === 4) break;
        }
        if (n > 0) {
          matched += 1;
          score += n;
        }
      }
      if (matched >= need && score > bestScore) {
        bestScore = score;
        bestAt = i;
      }
    }
    if (bestAt < 0) continue;
    let excerpt = windowAt(doc.text, bestAt);
    if (excerpt.toLowerCase().startsWith(doc.title.toLowerCase())) {
      excerpt = excerpt.slice(doc.title.length).trim();
    }
    if (excerpt.length < 80) continue;
    hits.push({
      score: bestScore,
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

  hits.sort((a, b) => b.score - a.score || b.hit.year - a.hit.year);
  const seen = new Set<string>();
  const out: TalkHit[] = [];
  for (const row of hits) {
    if (seen.has(row.hit.excerpt)) continue;
    seen.add(row.hit.excerpt);
    out.push(row.hit);
    if (out.length === limit) break;
  }
  return out;
}
